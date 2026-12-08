import member1Url from './assets/auto-combat/member-1.png';
import member2Url from './assets/auto-combat/member-2.png';
import member3Url from './assets/auto-combat/member-3.png';
import { equipmentLayerUrls, visualEquipmentLayers } from './equipment-art.js';
import type { VisualEquipment } from '../shared/auto-combat.js';

const memberBases: Record<string, string> = {
  'member-1': member1Url, 'member-2': member2Url, 'member-3': member3Url,
};

export function SquadSprite(props: { memberId: string; equipment?: VisualEquipment }) {
  return <div className="squad-sprite-preview" aria-hidden="true">
    <span className="squad-sprite-base" style={{ backgroundImage: `url(${memberBases[props.memberId] ?? member1Url})` }} />
    {visualEquipmentLayers(props.equipment).map((id) =>
      <span className="squad-sprite-layer" key={id}
        style={{ backgroundImage: `url(${equipmentLayerUrls[id]})` }} />)}
  </div>;
}
