import { ArrowRight, MapPin, Footprints, CircleHelp } from 'lucide-react';

import { locations } from './discovered';
import type { AvailableAction, GameState, LocationId } from '@/types/game';

const floors: { label: string; ids: LocationId[] }[] = [
  { label: '2F', ids: ['L04', 'L05', 'L06', 'L07', 'L03', 'L02', 'L01'] },
  { label: '층간', ids: ['L08', 'L09'] },
  { label: '1F', ids: ['L12', 'L10'] },
  { label: 'B1', ids: ['L11'] },
];

interface MapProps {
  state: GameState;
  onAction: (action: AvailableAction) => void;
}

export function ApartmentMap({ state, onAction }: MapProps) {
  const moves = state.available_actions.filter((item) => item.type === 'move');
  const help = state.available_actions.filter(
    (item) => item.type === 'request_assistance' && item.target_id.startsWith('assist_'),
  );
  const visited = new Set(state.discovered_locations);
  const known = (id: LocationId) =>
    id === state.location.id || visited.has(id) || moves.some((item) => item.target_id === id);

  return (
    <section className="r103-map">
      <div className="r103-map-key">
        <span>
          <MapPin size={15} />
          현재 위치
        </span>
        <span>
          <ArrowRight size={15} />
          이동 가능
        </span>
        <span>
          <Footprints size={15} />
          방문한 곳
        </span>
      </div>
      {floors.map(({ label, ids }) => {
        const visible = ids.filter(known);
        if (!visible.length) return null;
        return (
          <section key={label} className="r103-floor" aria-label={label}>
            <strong>{label}</strong>
            <div>
              {visible.map((id) => {
                const move = moves.find((item) => item.target_id === id);
                if (move)
                  return (
                    <button
                      key={id}
                      className="r103-npc-contact-button"
                      type="button"
                      onClick={() => onAction(move)}
                    >
                      <ArrowRight size={16} />
                      {move.label}
                    </button>
                  );
                if (state.location.id === id)
                  return (
                    <span key={id} aria-current="location">
                      <MapPin size={16} />
                      {state.location.name}
                    </span>
                  );
                return (
                  <span key={id}>
                    <Footprints size={14} />
                    {locations[id]}
                  </span>
                );
              })}
            </div>
          </section>
        );
      })}
      {!moves.length && <p className="r103-muted">지금은 이동할 수 없습니다.</p>}
      {help.length > 0 && (
        <div className="r103-map-help">
          {help.map((item) => (
            <button key={item.target_id} type="button" onClick={() => onAction(item)}>
              <CircleHelp size={16} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
