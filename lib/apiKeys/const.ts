/** The prefix of every API key, so secret scanners can spot a leaked one and the API can tell
 *  a key from a Privy token or an MCP access token without asking the database. */
export const API_KEY_PREFIX = "mn_key_";
