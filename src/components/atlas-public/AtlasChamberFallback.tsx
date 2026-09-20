import { Fingerprint } from "lucide-react";
import { ATLAS_PUBLIC_NODES, type AtlasPublicNodeId } from "./model";

export interface AtlasChamberFallbackProps {
  selectedId: AtlasPublicNodeId | null;
  onSelect: (id: AtlasPublicNodeId) => void;
}

export function AtlasChamberFallback({ selectedId, onSelect }: AtlasChamberFallbackProps) {
  return (
    <div className="atlas-fallback" aria-label="Atlas systems topology">
      <div className="atlas-fallback__ring" aria-hidden />
      <button
        type="button"
        className="atlas-fallback__core"
        data-selected={selectedId === "atlas-core"}
        onClick={() => onSelect("atlas-core")}
        aria-label="Inspect the Atlas constitutional layer"
      >
        <Fingerprint aria-hidden />
        <span>ATLAS</span>
      </button>
      {ATLAS_PUBLIC_NODES.map((node, index) => {
        const Icon = node.icon;
        return (
          <button
            key={node.id}
            type="button"
            className="atlas-fallback__node"
            data-slot={index}
            data-selected={selectedId === node.id}
            onClick={() => onSelect(node.id)}
            aria-label={`Inspect ${node.label}`}
          >
            <Icon aria-hidden />
            <span>{node.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}