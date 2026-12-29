export { buildRouterTableRt0700 } from './routerTable/rt0700Model';
export { buildFnicelC8RouterTable } from './routerTable/fnicelC8Model';

import { buildFnicelC8RouterTable } from './routerTable/fnicelC8Model';

export function buildLift240x200RouterTable() {
  return buildFnicelC8RouterTable({ redPlate: true, withLift: true });
}
