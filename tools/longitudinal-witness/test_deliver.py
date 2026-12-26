import copy, tempfile, unittest, urllib.error
from pathlib import Path
from deliver import Queue, confirmed, hash_text, validate, validate_endpoint
ENDPOINT="https://atlas.example/api/public/hooks/chatgpt-provenance"
def item():
    return {"source":{"provider":"chatgpt","accountRef":"test","conversationRef":"synthetic","messageRef":"m1","previousMessageRef":None,"identityStanding":"source_native"},"role":"user","content":"Synthetic receipt test","occurredAt":None,"observedAt":"2026-12-22T00:00:00Z"}
def response(e):
    return {"ok":True,"receipt":{"kind":"AtlasChatTurnCapture/v0","eventName":"self_provenance.chat_turn_captured","eventEmission":"recorded_or_duplicate","source":e["source"],"role":e["role"],"contentSha256":hash_text(e["content"]),"contentSizeBytes":len(e["content"].encode()),"custodyObjectPath":"synthetic/object"}}
class Tests(unittest.TestCase):
    def test_invalid_endpoint(self):
        for url in ("http://atlas.example/api/public/hooks/chatgpt-provenance","https://u:p@atlas.example/api/public/hooks/chatgpt-provenance","https://atlas.example/api/public/hooks/chatgpt-provenance?x=1","https://atlas.example/other"):
            with self.assertRaises(ValueError):validate_endpoint(url)
    def test_unsupported_extra_fields(self):
        e=item();e["extra"]="no"
        with self.assertRaises(ValueError):validate(e)
    def test_receipt_mismatch(self):
        e=item();r=response(e);r["receipt"]["contentSha256"]="bad"
        self.assertFalse(confirmed(r,e))
    def test_queue_retry_and_dedup(self):
        with tempfile.TemporaryDirectory() as tmp:
            q=Queue(Path(tmp)/"queue.db");e=item()
            self.assertEqual(q.enqueue(e),q.enqueue(e))
            self.assertEqual(q.counts(),{"pending":1})
            r=q.deliver(ENDPOINT,"synthetic",sender=lambda *a:{"ok":True,"receipt":{"eventEmission":"not_confirmed"}})
            self.assertEqual(r["failed"],1);self.assertEqual(q.counts(),{"pending":1})
            r=q.deliver(ENDPOINT,"synthetic",sender=lambda _,__,v:response(v))
            self.assertEqual(r["confirmed"],1);self.assertEqual(q.counts(),{"confirmed":1})
            self.assertEqual(q.deliver(ENDPOINT,"synthetic",sender=lambda *a:self.fail("duplicate send"))["confirmed"],0)
            q.db.close()
    def test_missing_secret_retains_pending(self):
        with tempfile.TemporaryDirectory() as tmp:
            q=Queue(Path(tmp)/"queue.db");q.enqueue(item())
            with self.assertRaises(ValueError):q.deliver(ENDPOINT,"")
            self.assertEqual(q.counts(),{"pending":1});q.db.close()
    def test_auth_failure_leaves_backlog(self):
        with tempfile.TemporaryDirectory() as tmp:
            q=Queue(Path(tmp)/"queue.db");q.enqueue(item())
            def fail(*args):raise urllib.error.HTTPError(ENDPOINT,401,"unauthorized",None,None)
            self.assertEqual(q.deliver(ENDPOINT,"synthetic",sender=fail)["failed"],1)
            self.assertEqual(q.counts(),{"pending":1});q.db.close()
if __name__=="__main__":unittest.main()
