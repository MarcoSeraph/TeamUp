/**
 * Formation preset positions for the tactical board.
 *
 * Coordinate system:
 *   posX: 0 = left sideline, 100 = right sideline
 *   posY: 0 = opponent's goal (attacking end, top), 100 = own goal (defending end, bottom)
 */

export interface FormationSlot {
  label: string  // e.g. 'GK', 'CB', 'ST'
  posX: number
  posY: number
}

export interface FormationPreset {
  name: string
  slots: FormationSlot[]
}

// --------------- 11-a-side formations ---------------

export const FORMATIONS_11: Record<string, FormationSlot[]> = {
  '4-4-2': [
    { label: 'GK',  posX: 50, posY: 94 },
    { label: 'RB',  posX: 10, posY: 72 },
    { label: 'RCB', posX: 32, posY: 78 },
    { label: 'LCB', posX: 68, posY: 78 },
    { label: 'LB',  posX: 90, posY: 72 },
    { label: 'RM',  posX: 10, posY: 45 },
    { label: 'RCM', posX: 32, posY: 48 },
    { label: 'LCM', posX: 68, posY: 48 },
    { label: 'LM',  posX: 90, posY: 45 },
    { label: 'RST', posX: 32, posY: 18 },
    { label: 'LST', posX: 68, posY: 18 },
  ],
  '4-3-3': [
    { label: 'GK', posX: 50, posY: 94 },
    { label: 'RB', posX: 10, posY: 72 },
    { label: 'RCB', posX: 32, posY: 78 },
    { label: 'LCB', posX: 68, posY: 78 },
    { label: 'LB', posX: 90, posY: 72 },
    { label: 'CDM', posX: 50, posY: 55 },
    { label: 'RCM', posX: 25, posY: 42 },
    { label: 'LCM', posX: 75, posY: 42 },
    { label: 'RW', posX: 12, posY: 18 },
    { label: 'ST', posX: 50, posY: 12 },
    { label: 'LW', posX: 88, posY: 18 },
  ],
  '3-5-2': [
    { label: 'GK', posX: 50, posY: 94 },
    { label: 'RCB', posX: 20, posY: 78 },
    { label: 'CB', posX: 50, posY: 82 },
    { label: 'LCB', posX: 80, posY: 78 },
    { label: 'RWB', posX: 5, posY: 52 },
    { label: 'RCM', posX: 25, posY: 50 },
    { label: 'CDM', posX: 50, posY: 58 },
    { label: 'LCM', posX: 75, posY: 50 },
    { label: 'LWB', posX: 95, posY: 52 },
    { label: 'RST', posX: 32, posY: 18 },
    { label: 'LST', posX: 68, posY: 18 },
  ],
  '4-2-3-1': [
    { label: 'GK', posX: 50, posY: 94 },
    { label: 'RB', posX: 10, posY: 72 },
    { label: 'RCB', posX: 32, posY: 78 },
    { label: 'LCB', posX: 68, posY: 78 },
    { label: 'LB', posX: 90, posY: 72 },
    { label: 'RCDM', posX: 35, posY: 58 },
    { label: 'LCDM', posX: 65, posY: 58 },
    { label: 'RW', posX: 8, posY: 32 },
    { label: 'CAM', posX: 50, posY: 35 },
    { label: 'LW', posX: 92, posY: 32 },
    { label: 'ST', posX: 50, posY: 12 },
  ],
  '5-3-2': [
    { label: 'GK', posX: 50, posY: 94 },
    { label: 'RWB', posX: 5, posY: 72 },
    { label: 'RCB', posX: 22, posY: 78 },
    { label: 'CB', posX: 50, posY: 82 },
    { label: 'LCB', posX: 78, posY: 78 },
    { label: 'LWB', posX: 95, posY: 72 },
    { label: 'RCM', posX: 25, posY: 48 },
    { label: 'CM', posX: 50, posY: 52 },
    { label: 'LCM', posX: 75, posY: 48 },
    { label: 'RST', posX: 32, posY: 18 },
    { label: 'LST', posX: 68, posY: 18 },
  ],
  '3-4-3': [
    { label: 'GK', posX: 50, posY: 94 },
    { label: 'RCB', posX: 20, posY: 78 },
    { label: 'CB', posX: 50, posY: 82 },
    { label: 'LCB', posX: 80, posY: 78 },
    { label: 'RM', posX: 8, posY: 55 },
    { label: 'RCM', posX: 32, posY: 50 },
    { label: 'LCM', posX: 68, posY: 50 },
    { label: 'LM', posX: 92, posY: 55 },
    { label: 'RW', posX: 15, posY: 18 },
    { label: 'ST', posX: 50, posY: 12 },
    { label: 'LW', posX: 85, posY: 18 },
  ],
}

// --------------- 8-a-side formations ---------------

export const FORMATIONS_8: Record<string, FormationSlot[]> = {
  '2-3-2': [
    { label: 'GK', posX: 50, posY: 90 },
    { label: 'RCB', posX: 28, posY: 72 },
    { label: 'LCB', posX: 72, posY: 72 },
    { label: 'RM', posX: 8, posY: 45 },
    { label: 'CM', posX: 50, posY: 48 },
    { label: 'LM', posX: 92, posY: 45 },
    { label: 'RST', posX: 30, posY: 15 },
    { label: 'LST', posX: 70, posY: 15 },
  ],
  '3-2-2': [
    { label: 'GK', posX: 50, posY: 90 },
    { label: 'RCB', posX: 18, posY: 72 },
    { label: 'CB', posX: 50, posY: 76 },
    { label: 'LCB', posX: 82, posY: 72 },
    { label: 'RCM', posX: 28, posY: 45 },
    { label: 'LCM', posX: 72, posY: 45 },
    { label: 'RST', posX: 30, posY: 15 },
    { label: 'LST', posX: 70, posY: 15 },
  ],
  '2-2-3': [
    { label: 'GK', posX: 50, posY: 90 },
    { label: 'RCB', posX: 28, posY: 72 },
    { label: 'LCB', posX: 72, posY: 72 },
    { label: 'RCM', posX: 28, posY: 48 },
    { label: 'LCM', posX: 72, posY: 48 },
    { label: 'RW', posX: 12, posY: 18 },
    { label: 'ST', posX: 50, posY: 10 },
    { label: 'LW', posX: 88, posY: 18 },
  ],
  '3-3-1': [
    { label: 'GK', posX: 50, posY: 90 },
    { label: 'RCB', posX: 18, posY: 72 },
    { label: 'CB', posX: 50, posY: 76 },
    { label: 'LCB', posX: 82, posY: 72 },
    { label: 'RM', posX: 10, posY: 45 },
    { label: 'CM', posX: 50, posY: 48 },
    { label: 'LM', posX: 90, posY: 45 },
    { label: 'ST', posX: 50, posY: 12 },
  ],
  '2-4-1': [
    { label: 'GK', posX: 50, posY: 90 },
    { label: 'RCB', posX: 28, posY: 72 },
    { label: 'LCB', posX: 72, posY: 72 },
    { label: 'RM', posX: 8, posY: 45 },
    { label: 'RCM', posX: 32, posY: 48 },
    { label: 'LCM', posX: 68, posY: 48 },
    { label: 'LM', posX: 92, posY: 45 },
    { label: 'ST', posX: 50, posY: 15 },
  ],
}

/** Get all formation names for a given team size */
export function getFormationNames(teamSize: number): string[] {
  const formations = teamSize === 8 ? FORMATIONS_8 : FORMATIONS_11
  return Object.keys(formations)
}

/** Get preset slots for a specific formation */
export function getFormationSlots(formation: string, teamSize: number): FormationSlot[] {
  const formations = teamSize === 8 ? FORMATIONS_8 : FORMATIONS_11
  // Mirror posX: preset data is defined from opponent's perspective (looking down),
  // but the pitch renders from team's perspective (looking up toward opponent's goal).
  // From team's POV: R = team's right hand = screen right = higher posX.
  return (formations[formation] || []).map(s => ({ ...s, posX: 100 - s.posX }))
}
