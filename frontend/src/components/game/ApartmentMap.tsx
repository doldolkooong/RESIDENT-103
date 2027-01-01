import { useState } from 'react';
import { ArrowRight, MapPin, Footprints, CircleHelp } from 'lucide-react';

import { locations } from './discovered';
import type { AvailableAction, GameState, LocationId } from '@/types/game';

const floors: { label: string; ids: LocationId[] }[] = [
  { label: '2F', ids: ['L04', 'L05', 'L06', 'L02', 'L07', 'L03', 'L01', 'L08', 'L09'] },
  { label: '1F', ids: ['L10', 'L12', 'L08', 'L09'] },
  { label: 'B1', ids: ['L11', 'L08'] },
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

  const [level, setLevel] = useState(
    () => floors.find((floor) => floor.ids.includes(state.location.id)) ?? floors[0],
  );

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
      <div className="r103-plan">
        <nav aria-label="층 선택">
          {floors.map((floor) => (
            <button
              key={floor.label}
              aria-pressed={level === floor}
              disabled={
                !floor.ids.some((id) => known(id) && id !== 'L08' && id !== 'L09') &&
                !floor.ids.includes(state.location.id)
              }
              onClick={() => setLevel(floor)}
            >
              {floor.label}
            </button>
          ))}
        </nav>
        <section className="r103-floor" aria-label={level.label}>
          <div data-floor={level.label}>
            {level.ids.map((id) => {
              if (!known(id))
                return (
                  <span key={id} aria-hidden="true" className="r103-unknown">
                    —
                  </span>
                );

              const move = moves.find((item) => item.target_id === id);
              if (move)
                return (
                  <button
                    data-room={id}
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
                  <span key={id} data-room={id} aria-current="location">
                    <MapPin size={16} />
                    {state.location.name}
                  </span>
                );
              return (
                <span key={id} data-room={id}>
                  <Footprints size={14} />
                  {locations[id]}
                </span>
              );
            })}
          </div>
        </section>
      </div>
      {moves.some((item) => !level.ids.includes(item.target_id as LocationId)) && (
        <div className="r103-map-help">
          {moves
            .filter((item) => !level.ids.includes(item.target_id as LocationId))
            .map((item) => (
              <button key={item.target_id} onClick={() => onAction(item)}>
                <ArrowRight size={16} />
                {item.label}
              </button>
            ))}
        </div>
      )}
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
