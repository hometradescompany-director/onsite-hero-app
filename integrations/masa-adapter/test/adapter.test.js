import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AdapterError,
  canonicalJson,
  hashJson,
  OfflineMockTransport,
  ProviderClient,
  serializedJsonByteLength,
  verifyExecutionReceipt,
  verifyReceipt
} from "../dist/index.js";

const capability = "social.search.read";
const attribution = [{ provider: "fixture-provider", source: "fixture://search", license: "CC0-1.0" }];
const fixture = {
  data: { items: ["offline result"] },
  attribution,
  providerRequestId: "fixture-request-7"
};

function request(overrides = {}) {
  return {
    id: "request-1",
    capability,
    input: { query: "offline" },
    provenance: {
      initiator: "local-example",
      purpose: "offline test",
      createdAt: "2026-01-02T03:04:05.000Z",
      source: "user"
    },
    ...overrides
  };
}

function authority(overrides = {}) {
  return {
    capabilities: [capability],
    maxRequests: 2,
    maxTimeoutMs: 100,
    maxRequestBytes: 1024,
    maxResponseBytes: 1024,
    ...overrides
  };
}

function liveTransport(execute = async () => fixture) {
  return {
    kind: "live",
    providerId: "injected-live-transport",
    capabilities: [{ id: capability, effect: "read-only", description: "Test-only transport." }],
    execute
  };
}

test("offline execution preserves provenance and attribution in a verifiable receipt", async () => {
  const client = new ProviderClient(new OfflineMockTransport({ [capability]: fixture }), authority());
  const input = request();
  const { result, receipt } = await client.execute(input);

  assert.deepEqual(result.data, fixture.data);
  assert.deepEqual(result.attribution, attribution);
  assert.deepEqual(receipt.provenance, input.provenance);
  assert.deepEqual(receipt.attribution, attribution);
  assert.equal(receipt.providerRequestId, fixture.providerRequestId);
  assert.equal(await verifyReceipt(receipt), true);
  assert.equal(await verifyExecutionReceipt(receipt, input, result), true);
  assert.equal(await verifyExecutionReceipt(receipt, input, { ...result, data: null }), false);
});

test("missing or ambiguous authority fails closed", () => {
  const transport = new OfflineMockTransport({ [capability]: fixture });
  assert.throws(() => new ProviderClient(transport, undefined), AdapterError);
  assert.throws(
    () => new ProviderClient(transport, authority({ capabilities: [] })),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );
});

test("authority and transport declarations are immutable snapshots", async () => {
  let calls = 0;
  const transport = liveTransport(async () => {
    calls += 1;
    return fixture;
  });
  const policy = authority();
  const client = new ProviderClient(transport, policy);
  policy.allowLive = true;
  policy.allowedDestinations = ["https://node.example"];
  transport.kind = "mock";
  transport.capabilities = [];
  transport.execute = async () => {
    calls += 100;
    return fixture;
  };

  await assert.rejects(
    client.execute(request()),
    (error) => error instanceof AdapterError && error.code === "live_disabled"
  );
  assert.equal(calls, 0);
});

test("authority validation uses the stored snapshot", async () => {
  let reads = 0;
  const policy = {
    ...authority(),
    get maxRequests() {
      reads += 1;
      return reads <= 3 ? 1 : Infinity;
    }
  };
  const client = new ProviderClient(new OfflineMockTransport({ [capability]: fixture }), policy);
  assert.equal(reads, 1);
  await client.execute(request());
  await assert.rejects(
    client.execute(request({ id: "request-2" })),
    (error) => error instanceof AdapterError && error.code === "request_limit_exceeded"
  );
  assert.throws(
    () => new ProviderClient(new OfflineMockTransport({ [capability]: fixture }), authority({ maxRequests: Infinity })),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );
});

test("unsupported capabilities are rejected before transport execution", async () => {
  let called = false;
  const transport = liveTransport(async () => {
    called = true;
    return fixture;
  });
  const client = new ProviderClient(transport, authority());

  await assert.rejects(
    client.execute(request({ capability: "web.fetch.read" })),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );
  assert.equal(called, false);

  const noCapability = new ProviderClient(
    new OfflineMockTransport({}),
    authority({ capabilities: [capability] })
  );
  await assert.rejects(
    noCapability.execute(request()),
    (error) => error instanceof AdapterError && error.code === "unsupported_capability"
  );
});

test("live execution is disabled by default and requires exact consent and destination authority", async () => {
  let calls = 0;
  const transport = liveTransport(async () => {
    calls += 1;
    return fixture;
  });
  const disabled = new ProviderClient(transport, authority());

  await assert.rejects(
    disabled.execute(request()),
    (error) => error instanceof AdapterError && error.code === "live_disabled"
  );
  assert.equal(calls, 0);

  const enabled = new ProviderClient(
    transport,
    authority({ allowLive: true, allowedDestinations: ["https://node.example"] })
  );
  const consent = {
    granted: true,
    approvedBy: "operator",
    approvedAt: "2026-01-02T03:04:05.000Z",
    purpose: "offline test",
    destination: "https://node.example"
  };
  await enabled.execute(request({ transmissionConsent: consent }));
  assert.equal(calls, 1);
  await assert.rejects(
    enabled.execute(request({
      id: "request-2",
      transmissionConsent: { ...consent, purpose: "different purpose" }
    })),
    (error) => error instanceof AdapterError && error.code === "consent_required"
  );
  await assert.rejects(
    enabled.execute(request({
      id: "request-3",
      transmissionConsent: { ...consent, destination: "https://other.example" }
    })),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );
});

test("timeout and caller cancellation abort the transport with structured errors", async () => {
  const waitingTransport = liveTransport(
    (_request, { signal }) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(fixture), 1_000);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new AdapterError("cancelled", { requestId: "provider-private-id" }));
        }, { once: true });
      })
  );
  const consent = {
    granted: true,
    approvedBy: "operator",
    approvedAt: "2026-01-02T03:04:05.000Z",
    purpose: "offline test",
    destination: "https://node.example"
  };
  const client = new ProviderClient(
    waitingTransport,
    authority({ allowLive: true, allowedDestinations: ["https://node.example"] })
  );
  const requestWithConsent = request({ transmissionConsent: consent });

  const timed = client.execute(requestWithConsent, { timeoutMs: 10 });
  requestWithConsent.id = "changed-after-submit";
  await assert.rejects(timed, (error) =>
    error instanceof AdapterError && error.code === "timeout" && error.requestId === "request-1"
  );

  const controller = new AbortController();
  const cancellable = request({ id: "request-2", transmissionConsent: consent });
  const pending = client.execute(cancellable, {
    signal: controller.signal
  });
  cancellable.id = "changed-after-submit";
  controller.abort();
  await assert.rejects(
    pending,
    (error) => error instanceof AdapterError && error.code === "cancelled" && error.requestId === "request-2"
  );

  let called = false;
  const invalidSignalClient = new ProviderClient(
    liveTransport(async () => {
      called = true;
      return fixture;
    }),
    authority({ allowLive: true, allowedDestinations: ["https://node.example"] })
  );
  await assert.rejects(
    invalidSignalClient.execute(request({ transmissionConsent: consent }), { signal: {} }),
    (error) => error instanceof AdapterError && error.code === "invalid_request"
  );
  assert.equal(called, false);
});

test("request count and payload size are bounded", async () => {
  const client = new ProviderClient(
    new OfflineMockTransport({ [capability]: fixture }),
    authority({ maxRequests: 1 })
  );
  await client.execute(request());
  await assert.rejects(
    client.execute(request({ id: "request-2" })),
    (error) => error instanceof AdapterError && error.code === "request_limit_exceeded"
  );

  const smallLimitClient = new ProviderClient(
    new OfflineMockTransport({ [capability]: fixture }),
    authority({ maxRequestBytes: 64 })
  );
  await assert.rejects(
    smallLimitClient.execute(request()),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );

  const smallResponseClient = new ProviderClient(
    new OfflineMockTransport({ [capability]: fixture }),
    authority({ maxResponseBytes: 8 })
  );
  await assert.rejects(
    smallResponseClient.execute(request()),
    (error) => error instanceof AdapterError && error.code === "transport_error"
  );
});

test("array request and result envelopes are rejected", async () => {
  let calls = 0;
  const transport = {
    ...liveTransport(async () => {
      calls += 1;
      return Object.assign([], { data: "x".repeat(2048), attribution: [] });
    }),
    kind: "mock"
  };
  const client = new ProviderClient(transport, authority({ maxRequestBytes: 512, maxResponseBytes: 64 }));
  const arrayRequest = Object.assign([], request({ input: "x".repeat(2048) }));
  await assert.rejects(
    client.execute(arrayRequest),
    (error) => error instanceof AdapterError && error.code === "invalid_request"
  );
  assert.equal(calls, 0);
  await assert.rejects(
    client.execute(request()),
    (error) => error instanceof AdapterError && error.code === "transport_error"
  );
  assert.equal(calls, 1);
});

test("transport errors are structured and do not expose raw details", async () => {
  const transport = liveTransport(async () => {
    throw new Error("api_token=do-not-disclose");
  });
  const client = new ProviderClient(
    transport,
    authority({ allowLive: true, allowedDestinations: ["https://node.example"] })
  );
  const consent = {
    granted: true,
    approvedBy: "operator",
    approvedAt: "2026-01-02T03:04:05.000Z",
    purpose: "offline test",
    destination: "https://node.example"
  };
  try {
    await client.execute(request({ transmissionConsent: consent }));
    assert.fail("expected transport error");
  } catch (error) {
    assert.ok(error instanceof AdapterError);
    assert.equal(error.code, "transport_error");
    assert.equal(JSON.stringify(error), JSON.stringify(error.toJSON()));
    assert.equal(JSON.stringify(error).includes("do-not-disclose"), false);
  }
});

test("transport AdapterErrors are normalized for synchronous throws and rejections", async () => {
  for (const execute of [
    () => {
      const error = new AdapterError("cancelled", { requestId: "provider-private-id" });
      error.message = "provider-private-message";
      throw error;
    },
    async () => {
      const error = new AdapterError("timeout", { requestId: "provider-private-id" });
      error.message = "provider-private-message";
      throw error;
    }
  ]) {
    const client = new ProviderClient({ ...liveTransport(execute), kind: "mock" }, authority());
    await assert.rejects(client.execute(request()), (error) => {
      assert.ok(error instanceof AdapterError);
      assert.equal(error.code, "transport_error");
      assert.equal(error.requestId, "request-1");
      assert.equal(error.message, "The provider transport failed.");
      assert.equal(JSON.stringify(error).includes("provider-private"), false);
      return true;
    });
  }
});

test("required input and data must be present but may be null", async () => {
  let calls = 0;
  const client = new ProviderClient({
    ...liveTransport(async () => {
      calls += 1;
      return { data: null, attribution: [] };
    }),
    kind: "mock"
  }, authority());
  const missingInput = request();
  delete missingInput.input;
  for (const input of [missingInput, request({ input: undefined })]) {
    await assert.rejects(client.execute(input), (error) => error.code === "invalid_request");
  }
  assert.equal(calls, 0);
  assert.equal((await client.execute(request({ input: null }))).result.data, null);
  assert.equal(calls, 1);

  for (const result of [{ attribution: [] }, { data: undefined, attribution: [] }]) {
    const invalidResultClient = new ProviderClient({
      ...liveTransport(async () => result),
      kind: "mock"
    }, authority());
    await assert.rejects(
      invalidResultClient.execute(request()),
      (error) => error instanceof AdapterError && error.code === "transport_error"
    );
  }
});

test("snapshot clone failures are invalid requests and do not consume quota", async () => {
  let calls = 0;
  const client = new ProviderClient(
    { ...liveTransport(async () => {
        calls += 1;
        return fixture;
      }), kind: "mock" },
    authority({ maxRequests: 1 })
  );
  const invalidInput = Object.assign([], { extra: () => 0 });

  await assert.rejects(
    client.execute(request({ input: invalidInput })),
    (error) => error instanceof AdapterError && error.code === "invalid_request"
  );
  assert.equal(calls, 0);
  await client.execute(request());
  assert.equal(calls, 1);
});

test("cloned requests are revalidated after enumerable getters", async () => {
  let capabilityReads = 0;
  let calls = 0;
  const base = request();
  const changing = {
    ...base,
    get capability() {
      capabilityReads += 1;
      return capabilityReads >= 3 ? "web.fetch.read" : capability;
    }
  };
  const client = new ProviderClient(
    { ...liveTransport(async () => {
        calls += 1;
        return fixture;
      }), kind: "mock" },
    authority({ capabilities: [capability] })
  );

  await assert.rejects(
    client.execute(changing),
    (error) => error instanceof AdapterError && error.code === "authority_denied"
  );
  assert.equal(calls, 0);
});

test("sparse attribution arrays are rejected as transport errors", async () => {
  const sparse = new Array(1);
  const client = new ProviderClient(
    { ...liveTransport(async () => ({ data: null, attribution: sparse })), kind: "mock" },
    authority()
  );

  await assert.rejects(
    client.execute(request()),
    (error) => error instanceof AdapterError && error.code === "transport_error"
  );
});

test("cloned results are validated and bounded after getters change", async () => {
  for (const makeResult of [
    () => {
      let reads = 0;
      return {
        get data() {
          reads += 1;
          return reads === 1 ? null : "x".repeat(2048);
        },
        attribution: []
      };
    },
    () => {
      let reads = 0;
      return {
        data: null,
        get attribution() {
          reads += 1;
          return reads === 1 ? [] : [null];
        }
      };
    }
  ]) {
    const client = new ProviderClient(
      { ...liveTransport(async () => makeResult()), kind: "mock" },
      authority()
    );
    await assert.rejects(
      client.execute(request()),
      (error) => error instanceof AdapterError && error.code === "transport_error"
    );
  }
});

test("result processing errors do not expose provider details", async () => {
  const client = new ProviderClient({
    ...liveTransport(async () => ({
      get data() {
        const error = new AdapterError("cancelled", { requestId: "provider-private-id" });
        error.message = "provider-private-message";
        throw error;
      },
      attribution: []
    })),
    kind: "mock"
  }, authority());
  await assert.rejects(client.execute(request()), (error) => {
    assert.ok(error instanceof AdapterError);
    assert.equal(error.code, "transport_error");
    assert.equal(error.requestId, "request-1");
    assert.equal(JSON.stringify(error).includes("provider-private"), false);
    return true;
  });
});

test("tampering with a receipt is detected", async () => {
  const client = new ProviderClient(new OfflineMockTransport({ [capability]: fixture }), authority());
  const input = request();
  const { receipt, result } = await client.execute(input);
  const tampered = { ...receipt, attribution: [] };
  assert.equal(await verifyReceipt(tampered), false);

  for (const changes of [
    { provenance: { ...receipt.provenance, purpose: "forged provenance" } },
    { attribution: [] },
    { providerRequestId: "different-provider-request" }
  ]) {
    const unsigned = { ...receipt, ...changes };
    const { receiptHash: _oldHash, ...payload } = unsigned;
    const forged = { ...payload, receiptHash: await hashJson(payload) };
    assert.equal(await verifyReceipt(forged), true);
    assert.equal(await verifyExecutionReceipt(forged, input, result), false);
  }

  const { receiptHash: _hash, providerRequestId: _id, ...withoutId } = receipt;
  assert.equal(
    await verifyExecutionReceipt({ ...withoutId, receiptHash: await hashJson(withoutId) }, input, result),
    false
  );
  const noIdClient = new ProviderClient(
    new OfflineMockTransport({ [capability]: { data: null, attribution: [] } }),
    authority()
  );
  const noId = await noIdClient.execute(input);
  assert.equal(await verifyExecutionReceipt(noId.receipt, input, noId.result), true);
  const { receiptHash: _oldHash, ...payload } = {
    ...noId.receipt,
    providerRequestId: "unexpected-provider-request"
  };
  assert.equal(
    await verifyExecutionReceipt({ ...payload, receiptHash: await hashJson(payload) }, input, noId.result),
    false
  );
});

test("execution receipt verification rejects array envelopes", async () => {
  const client = new ProviderClient(new OfflineMockTransport({ [capability]: fixture }), authority());
  const input = request();
  const { receipt, result } = await client.execute(input);
  const arrayResult = Object.assign([], { data: "unbound", attribution: result.attribution, providerRequestId: result.providerRequestId });
  const { receiptHash: _oldHash, ...payload } = { ...receipt, resultHash: await hashJson(arrayResult) };
  const legacyReceipt = { ...payload, receiptHash: await hashJson(payload) };
  assert.equal(await verifyReceipt(legacyReceipt), true);
  assert.equal(await verifyExecutionReceipt(legacyReceipt, input, arrayResult), false);

  const arrayRequest = Object.assign([], input);
  const { receiptHash: _otherHash, ...requestPayload } = { ...receipt, requestHash: await hashJson(arrayRequest) };
  const legacyRequestReceipt = { ...requestPayload, receiptHash: await hashJson(requestPayload) };
  assert.equal(await verifyReceipt(legacyRequestReceipt), true);
  assert.equal(await verifyExecutionReceipt(legacyRequestReceipt, arrayRequest, result), false);
});

test("the request is snapshotted before asynchronous transport execution", async () => {
  let received;
  const transport = liveTransport(async (transportRequest) => {
    received = transportRequest;
    return fixture;
  });
  const consent = {
    granted: true,
    approvedBy: "operator",
    approvedAt: "2026-01-02T03:04:05.000Z",
    purpose: "offline test",
    destination: "https://node.example"
  };
  const client = new ProviderClient(
    transport,
    authority({ allowLive: true, allowedDestinations: ["https://node.example"] })
  );
  const original = request({ transmissionConsent: consent });
  const expected = structuredClone(original);
  const pending = client.execute(original);
  original.input.query = "mutated after submit";
  const { receipt, result } = await pending;

  assert.equal(received.input.query, "offline");
  assert.equal(Object.isFrozen(received.input), true);
  assert.equal(await verifyExecutionReceipt(receipt, expected, result), true);
});

test("canonical hashing includes special object keys", async () => {
  const withProtoKey = JSON.parse('{"__proto__":"retained"}');
  assert.notEqual(await hashJson(withProtoKey), await hashJson({}));
});

test("bounded JSON sizing matches canonical encoding and stops at its limit", () => {
  const values = [
    null,
    true,
    false,
    12.5,
    "quotes: \" slash: \\ unicode: 🌍",
    ["array", null, 2],
    JSON.parse('{"__proto__":"retained","key":"value"}')
  ];
  for (const value of values) {
    assert.equal(
      serializedJsonByteLength(value, 10_000),
      new TextEncoder().encode(canonicalJson(value)).byteLength
    );
  }
  assert.equal(serializedJsonByteLength({ payload: "x".repeat(1_000_000) }, 8), 9);
});
