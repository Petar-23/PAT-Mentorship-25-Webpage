/** Optional browser hints. If the device provides no hints, the normal UI stays available. */
type DeviceHints = {
  connection?: { saveData?: boolean; effectiveType?: string }
  deviceMemory?: number
  hardwareConcurrency?: number
}

export function shouldConserveResources(device: DeviceHints = typeof navigator === 'undefined' ? {} : navigator): boolean {
  const { connection, deviceMemory, hardwareConcurrency } = device
  return connection?.saveData === true ||
    connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g' ||
    (deviceMemory !== undefined && deviceMemory > 0 && deviceMemory <= 2) ||
    (hardwareConcurrency !== undefined && hardwareConcurrency > 0 && hardwareConcurrency <= 2)
}
