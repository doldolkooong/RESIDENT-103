interface EvidenceHotspot {
  evidenceId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const EVIDENCE_HOTSPOTS: Record<string, readonly EvidenceHotspot[]> = {
  'bg/l01_normal': [
    {
      evidenceId: 'E01',
      x: 35,
      y: 55,
      width: 30,
      height: 30,
    },
  ],

  'bg/l02_normal': [
    {
      evidenceId: 'E02',
      x: 38,
      y: 73,
      width: 30,
      height: 10,
    },
    {
      evidenceId: 'E03',
      x: 72,
      y: 65,
      width: 23,
      height: 20,
    },
  ],

  'bg/l03_normal': [
    {
      evidenceId: 'E04',
      x: 21,
      y: 24,
      width: 23,
      height: 45,
    },
    {
      evidenceId: 'E06',
      x: 69,
      y: 25,
      width: 13,
      height: 30,
    },
  ],
};
