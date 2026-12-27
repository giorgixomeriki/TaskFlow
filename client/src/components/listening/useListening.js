import { createContext, useContext } from 'react';

/**
 * What the listening pages share. The studio provides it from the account, the downloads page from this device.
 * @type {React.Context<{today: string, level: string, studio: object|null, resources: object[], byKey: Map<string, object>, itemOf: (key: string) => object,
 *   mark: (key: string, changes: object) => void, record: (entry: {key: string, activity?: string, seconds?: number, answers?: object[], changes?: object}) => Promise<void>, isOffline?: boolean}>}
 */
export const ListeningContext = createContext(null);
export const useListening = () => useContext(ListeningContext);
