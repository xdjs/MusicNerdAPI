/** A contribution alone cannot establish a producer, featured billing or new studio vocals. */
export function inflatedCredit(document: string, copy: string) {
  if (
    /\b(?:produced|producer)\b/iu.test(copy) &&
    /\b(?:piano|guitar|keys|bass|drums?|synth|played|songwrit(?:er|ing)|co[- ]?writ(?:er|ing)|programming)\b/iu.test(
      document,
    ) &&
    !/\b(?:produc(?:ed|tion|tion credits?|er)|prod\.? by|beatmaker|produjo|produit|produziu|producción|produção)\b/iu.test(
      document,
    )
  )
    return true;
  if (
    /\b(?:featured (?:artist|guest|vocalist|singer|performer)|guest vocalist|featured on)\b/iu.test(
      copy,
    ) &&
    !/\b(?:featuring|featured|feat|ft|guest|con la participación de)\b/iu.test(document)
  )
    return true;
  if (
    /\b(?:sang|sings?|singer|vocalist|recorded (?:new )?vocals)\b/iu.test(copy) &&
    /\b(?:wrote|writ(?:er|ing)|written|co[- ]?writ(?:er|ing)|songwrit(?:er|ing)|programming|instrumental)\b/iu.test(
      document,
    ) &&
    !/\b(?:sang|sings?|singing|voice|vocal(?:ist|s)?|singer|canta|cantó|voz|chant)\b/iu.test(
      document,
    )
  )
    return true;
  if (
    /\b(?:new|fresh|original)\s+vocals?\b/iu.test(copy) &&
    /\bsampl(?:es?|ed|ing)\b[^.!?\n]{0,54}\b(?:vocals?|voice)\b/iu.test(document) &&
    !/\b(?:new|fresh|recorded)\s+vocals?\b/iu.test(document)
  )
    return true;
  return (
    /\b(?:credited\b[^.!?\n]{0,100}\bas|under (?:the )?(?:name|alias)|billed as)\b/iu.test(copy) &&
    /\b(?:adopted|took|changed|started using|began using|later used)\b[^.!?\n]{0,50}\b(?:name|alias|moniker)\b/iu.test(
      document,
    ) &&
    /\b(?:later|after|subsequently|eventually)\b/iu.test(document) &&
    !/\b(?:credited|billed|under (?:the )?(?:name|alias))\b/iu.test(document)
  );
}
