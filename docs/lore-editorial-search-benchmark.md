# Lore editorial search check

The dedicated Exa query replaces the generic Discogs keyword query. The links and release queries still use Tavily, structured Discogs lookup is unchanged, and Tavily handles the editorial query if Exa is unavailable. Results are candidates, not approved sources.

In a read-only Vercel Preview diagnostic on 2026-12-11, the exact planner and adapter found these first-ranked results with no fixture URLs in the search queries:

| Artist | First-ranked result | Local API reader |
| --- | --- | --- |
| Cherele | [Arkive's Meet Your Makers episode](https://arkive.co/episodes/meet-your-makers-cherele-floridas-finest-femcee/) | HTTP 200, 3,319 extracted characters; publisher page embeds the previously verified interview |
| TK | [Music Connection roundtable](https://www.musicconnection.com/hip-hop-roundtable-2026/) | HTTP 403, no extracted text |
| Hazelgrove | [Sumn Slight episode](https://open.spotify.com/episode/0M8whTF5OCyOs32O1pMOud) | HTTP 200, no extracted text; the publisher's [episode listing](https://feelgoodrva.com/sumnslight/) independently corroborates the subject |

A separate provider comparison with a more specific TK query also found the original 1883 interview through Exa. The local reader received HTTP 403 on that page as well. These are retrieval wins, not a signed-in end-to-end pass. Before promoting, verify that the deployed reader and relevance checks queue real coverage without treating unreadable links or unclear identities as verified. The benchmark did not write records, exercise the relevance model, or run with an authenticated editor.
