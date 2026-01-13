
import React, { useState, useRef, useMemo } from 'react';
import { 
  PaperSize, 
  PhotoPreset, 
  PHOTO_PRESETS, 
} from './types';
import { processIdPhoto } from './services/geminiService';
import LayoutPreview from './components/LayoutPreview';

const OUTFITS = [
  { id: 'none', label: 'Без изменений', prompt: '' },
  { id: 'suit', label: 'Деловой костюм', prompt: 'одень человека в строгий темный деловой костюм с галстуком и белой рубашкой' },
  { id: 'zsu', label: 'Форма ЗСУ', prompt: 'одень человека в современную военную форму ЗСУ (пиксель) с соответствующими знаками различия' },
];

const App: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSavingSheet, setIsSavingSheet] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<PhotoPreset>(PHOTO_PRESETS[0]);
  const [paperSize, setPaperSize] = useState<PaperSize>(PaperSize.A4);
  const [isLandscape, setIsLandscape] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [additionalParams, setAdditionalParams] = useState('');
  const [showPrintLayout, setShowPrintLayout] = useState(false);
  const [selectedOutfit, setSelectedOutfit] = useState(OUTFITS[0]);
  const [zoom, setZoom] = useState(1);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
        setProcessedImage(null);
        setShowPrintLayout(false);
        setZoom(1);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!image) return;
    setIsProcessing(true);
    
    // Combine outfit prompt with manual prompt
    const combinedPrompt = [selectedOutfit.prompt, prompt].filter(Boolean).join('. ');
    
    const result = await processIdPhoto(
      image,
      combinedPrompt,
      additionalParams,
      selectedPreset.label
    );
    if (result) {
      setProcessedImage(result);
    }
    setIsProcessing(false);
  };

  const getSheetBlob = async (): Promise<Blob | null> => {
    const imgSource = processedImage || image;
    if (!imgSource) return null;

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        const dpi = 300;
        const mmToPx = (mm: number) => Math.round((mm * dpi) / 25.4);

        const paperDimensions = {
          [PaperSize.A4]: { w: 210, h: 297 },
          [PaperSize.A5]: { w: 148, h: 210 },
          [PaperSize.A6]: { w: 105, h: 148 },
        };

        const dim = paperDimensions[paperSize];
        const sheetW = isLandscape ? dim.h : dim.w;
        const sheetH = isLandscape ? dim.w : dim.h;

        canvas.width = mmToPx(sheetW);
        canvas.height = mmToPx(sheetH);

        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const photoW = mmToPx(selectedPreset.widthMm);
        const photoH = mmToPx(selectedPreset.heightMm);
        const margin = mmToPx(8);
        const spacing = mmToPx(2);

        const sWidth = img.width;
        const sHeight = img.height;
        const sAspectRatio = sWidth / sHeight;
        const tAspectRatio = photoW / photoH;

        let sx, sy, sw, sh;

        // Apply zoom to the source crop logic
        // zoom 1 = fill exactly, zoom > 1 = crop closer
        const effectiveZoom = zoom;

        if (sAspectRatio > tAspectRatio) {
            sw = (sHeight * tAspectRatio) / effectiveZoom;
            sh = sHeight / effectiveZoom;
        } else {
            sw = sWidth / effectiveZoom;
            sh = (sWidth / tAspectRatio) / effectiveZoom;
        }
        
        sx = (sWidth - sw) / 2;
        sy = (sHeight - sh) / 2;

        const cols = Math.floor((sheetW - 16) / (selectedPreset.widthMm + 2)); 
        const rows = Math.floor((sheetH - 16) / (selectedPreset.heightMm + 2));

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const dx = margin + c * (photoW + spacing);
            const dy = margin + r * (photoH + spacing);
            ctx.drawImage(img, sx, sy, sw, sh, dx, dy, photoW, photoH);
            ctx.strokeStyle = '#e5e7eb';
            ctx.lineWidth = 1;
            ctx.strokeRect(dx, dy, photoW, photoH);
          }
        }
        canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
      };
      img.src = imgSource;
    });
  };

  const handleShare = async (saveFullSheet: boolean = false) => {
    const imgSource = processedImage || image;
    if (!imgSource) return;

    try {
      let blob: Blob | null;
      let filename = 'id_photo.png';

      if (saveFullSheet) {
        setIsSavingSheet(true);
        blob = await getSheetBlob();
        filename = `sheet_${paperSize}.png`;
        setIsSavingSheet(false);
      } else {
        const response = await fetch(imgSource);
        blob = await response.blob();
      }

      if (!blob) return;
      const file = new File([blob], filename, { type: 'image/png' });
      
      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: saveFullSheet ? 'Лист с фото' : 'Фото на документы',
          text: 'Создано в IDфотоМАСТЕР',
        });
      } else {
        alert('Поделиться не поддерживается в этом браузере.');
      }
    } catch (error) {
      console.error('Error sharing:', error);
      setIsSavingSheet(false);
    }
  };

  const handleDownload = async (saveFullSheet: boolean = false) => {
    const imgSource = processedImage || image;
    if (!imgSource) return;

    let url = imgSource;
    let filename = 'id_photo.png';

    if (saveFullSheet) {
      setIsSavingSheet(true);
      const blob = await getSheetBlob();
      if (!blob) {
        setIsSavingSheet(false);
        return;
      }
      url = URL.createObjectURL(blob);
      filename = `sheet_${paperSize}_${isLandscape ? 'landscape' : 'portrait'}.png`;
    }

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (saveFullSheet) {
      URL.revokeObjectURL(url);
      setIsSavingSheet(false);
    }
  };

  return (
    <div className="min-h-screen pb-48 max-w-2xl mx-auto flex flex-col bg-emerald-950 font-sans text-emerald-50">
      {/* Header */}
      <header className="p-5 sticky top-0 bg-emerald-950/95 backdrop-blur-xl z-50 flex items-center justify-between border-b border-emerald-900 shadow-2xl">
        <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center font-black text-emerald-950">ID</div>
            <h1 className="text-xl font-black tracking-tight">фото<span className="text-emerald-400">МАСТЕР</span></h1>
        </div>
        {image && (
            <button 
                onClick={() => setShowPrintLayout(!showPrintLayout)}
                className={`text-xs font-black px-5 py-2.5 rounded-full transition-all flex items-center gap-2 shadow-lg ${
                    showPrintLayout 
                    ? 'bg-white text-emerald-950 hover:bg-emerald-100' 
                    : 'bg-emerald-800 text-emerald-50 hover:bg-emerald-700'
                }`}
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>
                {showPrintLayout ? 'РЕДАКТОР' : 'ПЕЧАТЬ'}
            </button>
        )}
      </header>

      <main className="p-4 space-y-8 flex-1">
        {!image ? (
          <div className="flex flex-col gap-6 py-10 animate-fadeIn">
            <div className="bg-emerald-900/40 border-2 border-dashed border-emerald-700/50 rounded-[2.5rem] p-12 text-center space-y-8 shadow-2xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent pointer-events-none" />
              <div className="bg-emerald-800 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto text-emerald-300 shadow-2xl border border-emerald-700 transform group-hover:rotate-6 transition-transform">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-white">Готовое фото за секунды</h2>
                <p className="text-emerald-400/80 font-medium">Загрузите селфи, а наш AI сделает всё остальное</p>
              </div>
              <div className="flex flex-col gap-4 max-w-sm mx-auto">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 px-8 py-4.5 rounded-2xl transition-all font-black shadow-xl text-lg uppercase tracking-tight"
                >
                  Выбрать файл
                </button>
                <button 
                  onClick={() => cameraInputRef.current?.click()}
                  className="bg-emerald-800 hover:bg-emerald-700 text-white px-8 py-4.5 rounded-2xl transition-all font-black border border-emerald-700 uppercase tracking-tight"
                >
                  Сделать фото
                </button>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
              <input type="file" ref={cameraInputRef} onChange={handleFileUpload} accept="image/*" capture="user" className="hidden" />
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-fadeIn">
            {/* Editor Image Preview */}
            {!showPrintLayout ? (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div 
                    className="relative overflow-hidden rounded-[2.5rem] bg-emerald-950 flex items-center justify-center border-8 border-emerald-900 shadow-2xl mx-auto ring-1 ring-emerald-800"
                    style={{ 
                      width: '100%', 
                      maxWidth: '380px',
                      aspectRatio: `${selectedPreset.widthMm} / ${selectedPreset.heightMm}`
                    }}
                  >
                    <div 
                      className="w-full h-full transition-transform duration-200"
                      style={{ transform: `scale(${zoom})` }}
                    >
                      <img 
                        src={processedImage || image} 
                        alt="Preview" 
                        className="w-full h-full object-cover" 
                      />
                    </div>
                    
                    {!processedImage && (
                      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                          <div 
                              className="border-2 border-white/20 border-dashed rounded-[20%] shadow-[0_0_0_1000px_rgba(6,78,59,0.4)]"
                              style={{ width: '75%', height: '80%' }}
                          />
                          <div className="absolute top-6 px-4 py-1 bg-black/40 backdrop-blur-md rounded-full text-[10px] text-white/90 font-black uppercase tracking-[0.2em] border border-white/10">
                              Лицо по центру
                          </div>
                      </div>
                    )}

                    <button 
                      onClick={() => { setImage(null); setProcessedImage(null); }}
                      className="absolute top-4 right-4 bg-red-500/90 p-3 rounded-2xl hover:bg-red-500 transition shadow-2xl text-white backdrop-blur-sm"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                  </div>

                  {/* Zoom Slider */}
                  {!processedImage && (
                    <div className="max-w-[380px] mx-auto space-y-2">
                       <div className="flex justify-between items-center px-1">
                          <label className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Масштаб фото</label>
                          <span className="text-[10px] font-bold text-emerald-400">{Math.round(zoom * 100)}%</span>
                       </div>
                       <input 
                          type="range" 
                          min="0.5" 
                          max="3" 
                          step="0.01" 
                          value={zoom} 
                          onChange={(e) => setZoom(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-emerald-900 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                       />
                    </div>
                  )}
                </div>

                <div className="space-y-8">
                  {/* Outfits Selection */}
                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase tracking-[0.2em] text-emerald-500 ml-1">Одежда (ИИ)</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                      {OUTFITS.map(o => (
                        <button
                          key={o.id}
                          onClick={() => setSelectedOutfit(o)}
                          className={`py-3 px-5 rounded-2xl text-[10px] font-black border-2 transition-all whitespace-nowrap uppercase tracking-widest ${
                            selectedOutfit.id === o.id 
                            ? 'border-emerald-400 bg-emerald-800 text-white shadow-lg' 
                            : 'border-emerald-900 bg-emerald-900/30 text-emerald-500'
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase tracking-[0.2em] text-emerald-500 ml-1">Размер документа</label>
                    <div className="grid grid-cols-2 gap-3">
                      {PHOTO_PRESETS.map(p => (
                        <button
                          key={p.id}
                          onClick={() => setSelectedPreset(p)}
                          className={`py-5 px-4 rounded-[1.5rem] text-sm font-black border-2 transition-all flex flex-col items-center gap-1 ${
                            selectedPreset.id === p.id 
                            ? 'border-emerald-400 bg-emerald-800 text-white shadow-xl -translate-y-1' 
                            : 'border-emerald-900 bg-emerald-900/30 text-emerald-500 hover:bg-emerald-900/50'
                          }`}
                        >
                          <span className="opacity-40 text-[10px] font-bold">ФОРМАТ</span>
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5">
                    <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-[0.2em] text-emerald-500 ml-1">Дополнительные инструкции</label>
                        <input
                            type="text"
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="Напр.: Без очков, легкая ретушь..."
                            className="w-full bg-emerald-900/30 border-2 border-emerald-900 rounded-2xl p-5 text-sm text-emerald-50 focus:border-emerald-500 outline-none placeholder-emerald-800 shadow-inner transition-colors"
                        />
                    </div>
                  </div>

                  <button
                    disabled={isProcessing}
                    onClick={handleGenerate}
                    className={`w-full py-6 rounded-[2rem] font-black text-xl shadow-2xl transition-all uppercase tracking-widest ${
                      isProcessing 
                      ? 'bg-emerald-800 cursor-not-allowed opacity-70' 
                      : 'bg-emerald-500 hover:scale-[1.02] active:scale-95 text-emerald-950'
                    }`}
                  >
                    {isProcessing ? (
                      <span className="flex items-center justify-center gap-4">
                        <svg className="animate-spin h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        ОБРАБОТКА...
                      </span>
                    ) : 'СОЗДАТЬ ФОТО'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8 animate-fadeIn pb-40">
                <LayoutPreview 
                    image={processedImage || image || ''} 
                    paperSize={paperSize} 
                    preset={selectedPreset}
                    isLandscape={isLandscape}
                />
                
                <div className="space-y-6 bg-emerald-900/30 p-8 rounded-[2.5rem] border border-emerald-900 shadow-inner">
                  <div className="space-y-3">
                    <span className="text-xs font-black text-emerald-500 uppercase tracking-widest">Формат бумаги</span>
                    <div className="flex gap-2">
                        {Object.values(PaperSize).map(size => (
                        <button
                            key={size}
                            onClick={() => setPaperSize(size)}
                            className={`flex-1 py-4 rounded-2xl text-sm font-black transition-all ${
                            paperSize === size 
                            ? 'bg-emerald-400 text-emerald-950 shadow-xl' 
                            : 'bg-emerald-900/60 text-emerald-100 hover:bg-emerald-800'
                            }`}
                        >
                            {size}
                        </button>
                        ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-5 bg-emerald-950/60 rounded-2xl border border-emerald-900/50 shadow-inner">
                    <span className="text-sm font-bold text-emerald-100">Горизонтальный лист</span>
                    <button 
                        onClick={() => setIsLandscape(!isLandscape)}
                        className={`w-16 h-9 rounded-full transition-colors relative ${isLandscape ? 'bg-emerald-500' : 'bg-emerald-900'}`}
                    >
                        <div className={`absolute top-1 left-1 w-7 h-7 bg-white rounded-full transition-transform duration-300 shadow-xl ${isLandscape ? 'translate-x-7' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Control Bar */}
      {processedImage && (
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-emerald-950/95 backdrop-blur-3xl border-t border-emerald-900 flex flex-col gap-4 max-w-2xl mx-auto shadow-[0_-15px_60px_rgba(0,0,0,0.6)] z-[100]">
          {showPrintLayout ? (
            <div className="flex gap-4">
              <button 
                disabled={isSavingSheet}
                onClick={() => handleShare(true)}
                className="flex-1 bg-emerald-900 hover:bg-emerald-800 text-emerald-100 py-5 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 border border-emerald-800"
              >
                {isSavingSheet ? '...' : 'ПОДЕЛИТЬСЯ'}
              </button>
              <button 
                disabled={isSavingSheet}
                onClick={() => handleDownload(true)}
                className="flex-[2] bg-emerald-500 hover:bg-emerald-400 text-emerald-950 py-5 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 transition-all active:scale-95 shadow-xl"
              >
                {isSavingSheet ? (
                  <span className="flex items-center gap-3"><svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> СОХРАНЕНИЕ...</span>
                ) : (
                  <>СКАЧАТЬ ВЕСЬ ЛИСТ</>
                )}
              </button>
            </div>
          ) : (
            <div className="flex gap-4">
                <button 
                    onClick={() => handleShare(false)}
                    className="flex-1 bg-emerald-900 hover:bg-emerald-800 text-emerald-100 py-5 rounded-2xl font-black text-xs uppercase tracking-widest border border-emerald-800 shadow-xl"
                >
                    ПОДЕЛИТЬСЯ
                </button>
                <button 
                    onClick={() => handleDownload(false)}
                    className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 py-5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl"
                >
                    СКАЧАТЬ ФОТО
                </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default App;
