// Traducción al inglés de los textos de las reglas iniciales (para la interfaz en inglés).
// Las referencias normativas (legal_basis, artículos) se muestran en su idioma original (español).
const RENEWAL = 'The RNT must be renewed every year between January 1 and March 31; otherwise it is suspended automatically.';

export const RULES_EN = {
  'GEN-IDENT': {
    name: 'Identification of the person responsible for the service',
    description: 'A document identifying the person or company responsible for the service.',
    why_text: 'Tourists need to know who is responsible for the experience. Only authorized reviewers see it; it is never published.',
    expected_evidence: "ID document of the responsible person or the company's certificate of existence (PDF or image).",
    authority: 'Platform (internal policy)',
  },
  'GEN-TRANSPARENCIA': {
    name: 'Commitment to transparent prices and conditions',
    description: 'A statement that you will publish the total price in Colombian pesos (taxes included), known extra costs and the real conditions.',
    why_text: 'It is the basis of trust, and the law requires clear, truthful and sufficient information, with prices in pesos including taxes.',
    expected_evidence: 'Statement accepted on the platform.',
    authority: 'Platform (internal policy with verified legal basis)',
  },
  'GEN-RUT': {
    name: 'Tax ID registration (RUT)',
    description: 'Registration in the DIAN tax registry (RUT). To register in the RNT, guides and non-merchant accommodations identify themselves with the tax number from the RUT.',
    why_text: 'It is a prior step for the RNT. The general tax obligation depends on your activity and regime: an advisor confirms it.',
    expected_evidence: 'Copy of the RUT (PDF).',
    authority: 'DIAN',
  },
  'GEN-MERCANTIL': {
    name: 'Business registration with the Chamber of Commerce',
    description: 'Registration of the business or commercial establishment where applicable. Guides and non-merchant accommodations are not required to register to obtain the RNT.',
    why_text: 'If you operate as a business, this registration is usually required for other procedures, such as the RNT.',
    expected_evidence: 'Recent business registration certificate (PDF).',
    authority: 'Cartagena Chamber of Commerce',
  },
  'GEN-DATOS': {
    name: "Processing your customers' data",
    description: 'If you collect personal data from tourists, you need their prior and informed authorization, must tell them the purpose and respect their rights.',
    why_text: "Protecting your customers' data is a legal obligation and also builds trust.",
    expected_evidence: 'No evidence required on the platform.',
    authority: 'Superintendence of Industry and Commerce (SIC)',
  },
  'GUIA-TARJETA': {
    name: 'Professional tour guide card',
    description: 'Card issued by the Ministry of Commerce, Industry and Tourism after certifying competencies (technology degree in tour guiding, recognized qualification or related degree with SENA equivalence course).',
    why_text: 'By law, a tour guide is someone registered in the RNT with a professional card. Without it, we do not publish guided tours.',
    expected_evidence: 'Professional tour guide card (photo or PDF).',
    authority: 'Ministry of Commerce, Industry and Tourism',
  },
  'GUIA-RNT': {
    name: 'Valid registration in the National Tourism Registry (RNT)',
    description: `Tour guides must register in the RNT; the registry is their single identification document as a guide. ${RENEWAL}`,
    why_text: 'It is mandatory to work as a guide. The platform does not issue the RNT: it only reviews your certificate.',
  },
  'ALOJ-RNT': {
    name: 'Valid RNT registration (accommodation)',
    description: `Hotels, hostels, glamping, vacation rentals and other tourist lodging must register in the RNT. ${RENEWAL}`,
    why_text: 'Tourist accommodation, including vacation rentals, is a category required to register in the RNT.',
  },
  'AGEN-RNT': {
    name: 'Valid RNT registration (agency or operator)',
    description: `Travel agencies, wholesalers and tour operators must register in the RNT; if they offer adventure tourism they must state it in the form. ${RENEWAL}`,
    why_text: 'Agencies and operators are a category required to register in the RNT.',
  },
  'NAUT-RNT': {
    name: "RNT of the nautical activity's operator",
    description: 'Nautical operators are not a category of their own in the list of businesses required to register in the RNT; it applies if they operate as a tour operator or if the Ministry decides so.',
    why_text: 'Until a lawyer validates it, the platform requires it conservatively, because whoever sells the boat trip usually operates as a tour operator.',
    expected_evidence: "The operator's RNT certificate or an advisor's opinion that it does not apply.",
    authority: 'MinCIT — RNT',
  },
  'NAUT-EMBARCACION': {
    name: 'Boat documents from the maritime authority',
    description: "Registration, navigation certificates and operating permit for the boat to carry tourists.",
    why_text: 'Safety at sea depends on the boat being authorized to carry tourists.',
    expected_evidence: 'Boat documents issued by the maritime authority (PDF or image).',
    authority: 'DIMAR — Cartagena Port Authority',
  },
  'NAUT-OPERADOR': {
    name: 'Agreement with the boat operator',
    description: "If the boat isn't yours, identify who operates it and attach their authorization.",
    why_text: 'Tourists must know who is responsible for transport at sea.',
    expected_evidence: "Agreement or letter from the operator with a copy of their maritime documents.",
    authority: 'Platform (internal policy)',
  },
  'NAUT-TRIPULACION': {
    name: 'License of the person operating the boat',
    description: 'Qualification of the captain, skipper or driver operating the service.',
    why_text: "The business registration isn't enough: whoever drives must also be qualified.",
    expected_evidence: 'Valid navigation license or certificate.',
    authority: 'DIMAR',
  },
  'NAUT-SEGURIDAD': {
    name: 'Safety equipment and protocol on board',
    description: 'Life jackets for everyone, communication devices and an emergency protocol.',
    why_text: 'It may be required by the maritime authority; until that is validated, we ask for it as good practice.',
    expected_evidence: 'Statement of equipment and protocol.',
    authority: 'DIMAR',
  },
  'GAST-RNT': {
    name: 'RNT for a restaurant or bar (voluntary)',
    description: `Registering restaurants and bars in the RNT is voluntary. If you register, upload it and we will show it on your profile. ${RENEWAL}`,
    why_text: "It is not required to publish your food experience, but it adds trust.",
    expected_evidence: 'Valid RNT certificate, if you registered.',
  },
  'GAST-MANIPULACION': {
    name: 'Food handling training',
    description: 'Proof of training for the people who prepare and serve food.',
    why_text: "It protects the health of tourists and your community.",
    expected_evidence: 'Food handling course certificate.',
    authority: 'District health authority',
  },
  'GAST-SANITARIO': {
    name: 'Sanitary conditions where you cook',
    description: 'Health inspection or sanitary report for the premises, where applicable.',
    why_text: 'It may be mandatory depending on your type of establishment; an advisor will guide you.',
    expected_evidence: 'Sanitary report or inspection record.',
    authority: 'District health authority',
  },
  'RECR-RNT': {
    name: 'RNT depending on how your recreational activity is classified',
    description: 'Recreational activities are not an RNT category of their own; it applies if you operate as a tour operator or as an ecotourism or agritourism park.',
    why_text: 'It depends on how your activity is classified; the reviewer confirms it.',
    expected_evidence: "RNT certificate or an opinion that it does not apply.",
    authority: 'MinCIT — RNT',
  },
  'RECR-SEGURIDAD': {
    name: 'Physical and safety requirements disclosed',
    description: 'State the minimum age, required physical condition and risks of the activity.',
    why_text: 'It helps tourists choose well and avoids misunderstandings.',
    expected_evidence: 'Statement on the platform.',
    authority: 'Platform (recommendation)',
  },
  'ART-INFO': {
    name: 'Crafts: no additional registration requirement on the platform',
    description: 'Selling crafts and running workshops do not appear in the list of businesses required to register in the RNT. If you also offer tourism services (guiding, transport, accommodation), add that activity.',
    why_text: "We avoid asking you for procedures that don't apply to you; if your case is different, an advisor will guide you.",
    expected_evidence: 'No evidence required.',
    authority: 'Platform (internal policy)',
  },
};
export const RNT_BASE_EN = {
  expected_evidence: 'Valid National Tourism Registry certificate (downloaded from the chamber of commerce platform).',
  authority: 'MinCIT — RNT managed by the chambers of commerce',
};
