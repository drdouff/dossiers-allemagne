export const DOC_STATUS: Record<string, { label: string; color: string }> = {
  a_remplir: { label: 'À remplir', color: 'secondary' },
  rempli: { label: 'Rempli', color: 'primary' },
  valide: { label: 'Validé', color: 'success' },
  envoye: { label: 'Envoyé', color: 'dark' },
};

export const VISA_STATUS: Record<string, { label: string; color: string }> = {
  non_commence: { label: 'Non commencé', color: 'secondary' },
  rdv_pris: { label: 'RDV pris', color: 'info' },
  depose: { label: 'Déposé', color: 'primary' },
  accorde: { label: 'Accordé', color: 'success' },
  refuse: { label: 'Refusé', color: 'danger' },
};

export const RECOGNITION_STATUS: Record<string, { label: string; color: string }> = {
  non_commencee: { label: 'Non commencée', color: 'secondary' },
  en_cours: { label: 'En cours', color: 'info' },
  deficit: { label: 'Mesure de compensation', color: 'warning' },
  obtenue: { label: 'Obtenue', color: 'success' },
  refusee: { label: 'Refusée', color: 'danger' },
};

export const GERMAN_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const ATTACHMENT_CATEGORIES: Record<string, string> = {
  passeport: 'Passeport',
  acte_naissance: 'Acte de naissance',
  photo: "Photo d'identité",
  diplome: 'Diplôme',
  releve_notes: 'Relevé de notes',
  certificat_allemand: "Certificat d'allemand",
  cv: 'CV',
  lettre_motivation: 'Lettre de motivation',
  contrat: 'Contrat de formation',
  casier_judiciaire: 'Casier judiciaire',
  certificat_medical: 'Certificat médical',
  autre: 'Autre',
};

export const FIELD_TYPES: Record<string, string> = {
  text: 'Texte',
  multiline: 'Texte multiligne',
  checkbox: 'Case à cocher',
  radio: 'Bouton radio',
  choice: 'Liste',
};

export function entries<T>(obj: Record<string, T>): { key: string; value: T }[] {
  return Object.keys(obj).map((key) => ({ key, value: obj[key] }));
}
