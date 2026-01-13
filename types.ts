
export enum PaperSize {
  A4 = 'A4',
  A5 = 'A5',
  A6 = 'A6'
}

export enum PhotoStandard {
  Standard3x4 = '3x4 см',
  Passport = '3.5x4.5 см (Паспорт)',
  Visa = '5x5 см (Виза)',
  Custom = 'Свой размер'
}

export interface PhotoPreset {
  id: PhotoStandard;
  widthMm: number;
  heightMm: number;
  label: string;
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  { id: PhotoStandard.Standard3x4, widthMm: 30, heightMm: 40, label: '3 x 4 см' },
  { id: PhotoStandard.Passport, widthMm: 35, heightMm: 45, label: '3.5 x 4.5 см' },
  { id: PhotoStandard.Visa, widthMm: 50, heightMm: 50, label: '5 x 5 см' },
];

export interface AppState {
  image: string | null;
  processedImage: string | null;
  isProcessing: boolean;
  selectedPreset: PhotoPreset;
  paperSize: PaperSize;
  isLandscape: boolean;
  prompt: string;
  additionalParams: string;
}
