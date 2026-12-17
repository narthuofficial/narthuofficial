import {
  DEFAULT_VEHICLE_ID,
  getVehicleById,
  isValidVehicleId,
  VehicleDefinition,
  VehicleId,
} from './VehicleRegistry';

const SELECTED_VEHICLE_STORAGE_KEY = 'slapins_selected_vehicle_id_v1';

export function getSelectedVehicleId(): VehicleId {
  if (typeof window === 'undefined') return DEFAULT_VEHICLE_ID;
  try {
    const saved = window.localStorage.getItem(SELECTED_VEHICLE_STORAGE_KEY);
    return isValidVehicleId(saved) ? saved : DEFAULT_VEHICLE_ID;
  } catch {
    return DEFAULT_VEHICLE_ID;
  }
}

export function setSelectedVehicleId(id: VehicleId): VehicleId {
  const validated = isValidVehicleId(id) ? id : DEFAULT_VEHICLE_ID;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SELECTED_VEHICLE_STORAGE_KEY, validated);
    } catch {
      // Ignore storage quota or private mode issues
    }
  }
  return validated;
}

export function getSelectedVehicleDefinition(): VehicleDefinition {
  return getVehicleById(getSelectedVehicleId());
}
