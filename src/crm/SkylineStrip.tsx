import { useMemo } from "react";
import { countStatuses, floorLabel, groupByTowerAndFloor, unitStatus, type Unit, type UnitStatus } from "./units";

/** The two towers drawn from the live inventory: one block per unit, ground floor at the bottom. */
export function SkylineStrip({ units }: { units: Unit[] }) {
  const towers = useMemo(() => groupByTowerAndFloor(units), [units]);
  if (!units.length) return null;
  const count = (status: UnitStatus) => units.filter(unit => unitStatus(unit) === status).length;
  return <div className="skyline"><div className="skyline-towers" aria-hidden="true">{towers.map(tower => <div key={tower.tower} className="skyline-tower">
    {[...tower.floors].reverse().map(floor => <div key={floor.floor} title={floorLabel(floor.floor)}>{floor.units.map(unit => <i key={unit.id} className={`is-${unitStatus(unit)}`} />)}</div>)}
  </div>)}</div>
    <p><i /><b>{count("available")}</b> available <i className="is-blocked" /><b>{count("blocked")}</b> blocked <i className="is-booked" /><b>{count("booked")}</b> sold</p></div>;
}
