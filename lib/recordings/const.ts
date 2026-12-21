/** A recording's ISRC: the code it keeps on every music service. */
export const ISRC = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;
/** An Apple Music catalog ID, for a song or an artist. */
export const APPLE_ID = /^[1-9]\d{0,19}$/;
/** How long one outside lookup may take. */
export const RECORDING_LOOKUP_MS = 4000;
/** The most artists read from one recording's credit. */
export const RECORDING_ARTISTS_MAX = 6;
