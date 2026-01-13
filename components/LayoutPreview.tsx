
import React from 'react';
import { PaperSize, PhotoPreset } from '../types';

interface LayoutPreviewProps {
  image: string;
  paperSize: PaperSize;
  preset: PhotoPreset;
  isLandscape: boolean;
}

const LayoutPreview: React.FC<LayoutPreviewProps> = ({ image, paperSize, preset, isLandscape }) => {
  // Paper sizes in mm (portrait)
  const dimensions = {
    [PaperSize.A4]: { w: 210, h: 297 },
    [PaperSize.A5]: { w: 148, h: 210 },
    [PaperSize.A6]: { w: 105, h: 148 },
  };

  const paper = dimensions[paperSize];
  const paperW = isLandscape ? paper.h : paper.w;
  const paperH = isLandscape ? paper.w : paper.h;

  // Aspect ratio for the preview container
  const ratio = paperW / paperH;

  // Calculate how many fit
  const cols = Math.floor((paperW - 10) / preset.widthMm); // 5mm padding each side
  const rows = Math.floor((paperH - 10) / preset.heightMm);
  const totalPhotos = cols * rows;

  return (
    <div className="flex flex-col items-center gap-4 w-full p-4">
      <div 
        className="bg-white shadow-2xl relative overflow-hidden transition-all duration-300"
        style={{
          width: '100%',
          aspectRatio: `${ratio}`,
          maxWidth: '400px',
        }}
      >
        <div 
          className="grid gap-1 p-[2%] h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
          }}
        >
          {Array.from({ length: Math.min(totalPhotos, 24) }).map((_, i) => (
            <div key={i} className="relative w-full h-full border border-gray-100">
                <img 
                    src={image} 
                    alt="ID" 
                    className="w-full h-full object-cover"
                />
            </div>
          ))}
        </div>
      </div>
      <p className="text-emerald-200 text-sm font-medium">
        Размещено {totalPhotos} фото на листе {paperSize}
      </p>
    </div>
  );
};

export default LayoutPreview;
