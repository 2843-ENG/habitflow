/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useCallback } from 'react';
import {
  Move,
  RotateCcw,
} from 'lucide-react';

export interface ImagePositionValues {
  positionX: number; // 0 ~ 100
  positionY: number; // 0 ~ 100
  fitMode: 'cover' | 'contain' | 'fill' | 'tile';
  scale: number; // 100 ~ 250
}

interface ImagePositionControlProps {
  imageUrl: string;
  values: ImagePositionValues;
  onChange: (newValues: ImagePositionValues) => void;
  title?: string;
  compact?: boolean;
}

export const ImagePositionControl: React.FC<ImagePositionControlProps> = ({
  imageUrl,
  values,
  onChange,
  title = '背景图显示位置与画面裁剪微调',
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const { positionX = 50, positionY = 50, fitMode = 'cover', scale = 100 } = values;

  // Calculate position percentage from mouse/touch event on container
  const updatePositionFromEvent = useCallback(
    (e: React.MouseEvent<HTMLDivElement> | MouseEvent | React.TouchEvent<HTMLDivElement> | TouchEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

      let x = ((clientX - rect.left) / rect.width) * 100;
      let y = ((clientY - rect.top) / rect.height) * 100;

      x = Math.max(0, Math.min(100, Math.round(x)));
      y = Math.max(0, Math.min(100, Math.round(y)));

      onChange({
        ...values,
        positionX: x,
        positionY: y,
      });
    },
    [onChange, values]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDragging(true);
    updatePositionFromEvent(e);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging) {
      updatePositionFromEvent(e);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    setIsDragging(true);
    updatePositionFromEvent(e);
  };

  const handleReset = () => {
    onChange({
      positionX: 50,
      positionY: 50,
      fitMode: 'cover',
      scale: 100,
    });
  };

  if (!imageUrl) return null;

  return (
    <div className="space-y-3.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Move className="w-4 h-4 text-[#5c67f2]" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {title}
          </span>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
          title="恢复默认显示位置"
        >
          <RotateCcw className="w-3 h-3" />
          <span>重置位置</span>
        </button>
      </div>

      {/* Main Interactive Focal Picker (Full width without 9-grid) */}
      <div className="w-full flex flex-col items-center">
        <div
          ref={containerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={(e) => {
            if (isDragging) updatePositionFromEvent(e);
          }}
          onTouchEnd={handleMouseUp}
          className="relative w-full h-44 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-600 shadow-inner cursor-crosshair group selection:bg-transparent touch-none"
          style={{
            backgroundImage: `url(${imageUrl})`,
            backgroundPosition: `${positionX}% ${positionY}%`,
            backgroundSize:
              fitMode === 'contain'
                ? 'contain'
                : fitMode === 'fill'
                ? '100% 100%'
                : fitMode === 'tile'
                ? 'auto'
                : `${scale}%`,
            backgroundRepeat: fitMode === 'tile' ? 'repeat' : 'no-repeat',
          }}
        >
          {/* Rule of Thirds Grid Overlay */}
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-25 group-hover:opacity-40 transition-opacity">
            <div className="border-r border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div />
          </div>

          {/* Target Focal Marker Ring */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-all duration-75"
            style={{
              left: `${positionX}%`,
              top: `${positionY}%`,
            }}
          >
            <div className="relative flex items-center justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-white bg-indigo-500/40 shadow-lg shadow-black/50 animate-pulse flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-amber-300" />
              </div>
              {/* Crosshairs */}
              <div className="absolute w-10 h-0.5 bg-white/70" />
              <div className="absolute h-10 w-0.5 bg-white/70" />
            </div>
          </div>

          {/* Instruction Tip */}
          <div className="absolute bottom-1.5 left-2 right-2 px-2 py-0.5 rounded bg-slate-900/70 text-white text-[10px] text-center backdrop-blur-xs font-medium pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            拖拽或点击画面可任意调整显示中心
          </div>
        </div>

        <div className="mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-3">
          <span>X: <strong className="text-[#5c67f2]">{positionX}%</strong></span>
          <span>Y: <strong className="text-[#5c67f2]">{positionY}%</strong></span>
          <span>缩放: <strong className="text-[#5c67f2]">{scale}%</strong></span>
        </div>
      </div>

      {/* Sliders & Fit Options */}
      <div className="space-y-2.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
        {/* Horizontal Position Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              水平微调 (X 轴)
            </span>
            <span className="font-mono text-slate-400">
              {positionX === 0 ? '靠左' : positionX === 100 ? '靠右' : `${positionX}%`}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={positionX}
            onChange={(e) =>
              onChange({
                ...values,
                positionX: parseInt(e.target.value, 10),
              })
            }
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#5c67f2]"
          />
        </div>

        {/* Vertical Position Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              垂直微调 (Y 轴)
            </span>
            <span className="font-mono text-slate-400">
              {positionY === 0 ? '靠顶' : positionY === 100 ? '靠底' : `${positionY}%`}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={positionY}
            onChange={(e) =>
              onChange({
                ...values,
                positionY: parseInt(e.target.value, 10),
              })
            }
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#5c67f2]"
          />
        </div>

        {/* Zoom / Scale Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <span>画面放大/裁切 (Zoom)</span>
            </span>
            <span className="font-mono text-slate-400">{scale}%</span>
          </div>
          <input
            type="range"
            min="100"
            max="250"
            step="5"
            value={scale}
            onChange={(e) =>
              onChange({
                ...values,
                scale: parseInt(e.target.value, 10),
              })
            }
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#5c67f2]"
          />
        </div>

        {/* Fit Mode Switcher */}
        {!compact && (
          <div className="pt-1">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              画面填充模式
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'cover', label: '等比填充 (Cover)' },
                { id: 'contain', label: '等比完整 (Contain)' },
                { id: 'fill', label: '拉伸铺满 (Fill)' },
                { id: 'tile', label: '平铺 (Tile)' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...values,
                      fitMode: item.id as any,
                    })
                  }
                  className={`py-1.5 px-2 rounded-xl text-[10px] font-bold transition-all cursor-pointer truncate ${
                    fitMode === item.id
                      ? 'bg-[#5c67f2] text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
