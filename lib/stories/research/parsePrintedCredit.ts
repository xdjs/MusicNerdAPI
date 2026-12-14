export function parsePrintedCredit(printed: string) {
  if (!printed || printed.length > 180 || /[\p{Cc}\p{Cf}]/u.test(printed)) return null;
  const m =
    /^(prod(?:uced|\.)? by|mixed by|mastered by|written by|featuring:)\s+([\p{L}\p{N}][\p{L}\p{M}\p{N} '’&,+_-]{0,139})$/iu.exec(
      printed,
    );
  if (
    !m ||
    /\b(?:clip|video|visuals?|photography|artwork|cover|trailer|remix|except|only|album|film|additional|originally|not|but|by|for|tracks?|excluding)\b/iu.test(
      m[2],
    )
  )
    return null;
  const prefix = m[1].toLowerCase();
  let role = "producer";
  if (prefix === "mixed by") role = "mixing";
  if (prefix === "mastered by") role = "mastering";
  if (prefix === "written by") role = "writer";
  if (prefix === "featuring:") role = "featured";
  return { role, byline: m[2] };
}
