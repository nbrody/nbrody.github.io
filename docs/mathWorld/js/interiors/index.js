/**
 * Interior scene registry.
 *
 * Maps interior IDs (used on `userData.interiorId` of entrance markers)
 * to their constructor class. main.js looks up the id here when the
 * player presses E on an entrance.
 *
 * Each interior class extends InteriorBase — see interiorBase.js for
 * the contract.
 */

import { GratefulDeadArchiveInterior } from './gratefulDeadArchive.js';
import { FacultyOffice412Interior } from './facultyOffice412.js';
import { IMSAuditoriumInterior } from './imsAuditorium.js';

import { ChicagoAthleticInterior } from './chicago/athletic.js';
import { OvenGrinderInterior } from './chicago/ovenGrinder.js';

import { roomFor } from './addressRooms.js';
import { addresses } from '../cities/santaCruz/addresses.js';
import { eastBay, islaVista, santaBarbara, carmelValley, lagunaBeach } from '../cities/addresses.js';

export const INTERIORS = {
    ...Object.fromEntries([...addresses,...eastBay,...islaVista,...santaBarbara,...carmelValley,...lagunaBeach].map(a => [a.id,roomFor(a)])),
    gratefulDeadArchive: GratefulDeadArchiveInterior,
    facultyOffice412: FacultyOffice412Interior,
    imsAuditorium: IMSAuditoriumInterior,
    chicagoAthletic: ChicagoAthleticInterior,
    ovenGrinder: OvenGrinderInterior
};

export { InteriorBase } from './interiorBase.js';
