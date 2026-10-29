/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import {
  X,
  User,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { UserProfile } from '../types';
import { DEFAULT_USER_PROFILE } from '../storage';
import { UserAvatar } from './UserAvatar';

interface EditProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (updatedProfile: UserProfile) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  profile,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(profile.name || DEFAULT_USER_PROFILE.name);
  const [tagline, setTagline] = useState(profile.tagline || DEFAULT_USER_PROFILE.tagline || '');
  const [avatar, setAvatar] = useState(profile.avatar || '');
  const [customUrl, setCustomUrl] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle local image file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('请上传有效的图片文件 (JPG/PNG/WebP/GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('图片大小不能超过 5MB');
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setAvatar(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomUrl = () => {
    if (customUrl.trim()) {
      setAvatar(customUrl.trim());
      setCustomUrl('');
      setUploadError(null);
    }
  };

  const handleClearAvatar = () => {
    setAvatar('');
    setUploadError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || DEFAULT_USER_PROFILE.name;
    onSave({
      name: cleanName,
      tagline: tagline.trim() || undefined,
      avatar: avatar.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200 text-xs">
        {/* Header */}
        <div className="relative p-6 pb-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-indigo-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#5c67f2] to-[#808cf8] text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  自定义个人资料
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  设置专属头像与个性名称
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4.5 max-h-[75vh] overflow-y-auto">
          {/* Avatar Live Preview & Upload Area */}
          <div className="flex flex-col items-center justify-center gap-3 py-1">
            <div className="relative group">
              <div className="w-20 h-20 rounded-full ring-4 ring-indigo-500/20 overflow-hidden shadow-lg shadow-indigo-500/15 flex items-center justify-center">
                <UserAvatar
                  avatar={avatar}
                  name={name}
                  size="xl"
                  className="w-full h-full"
                />
              </div>

              {/* Upload Overlay Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 rounded-full bg-slate-900/40 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-2xs"
                title="更换本地头像"
              >
                <Upload className="w-5 h-5" />
                <span className="text-[10px] font-bold mt-0.5">上传</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-bold text-[#5c67f2] dark:text-indigo-400 hover:underline cursor-pointer flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>上传本地头像</span>
              </button>
              {avatar.trim().length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAvatar}
                  className="text-xs text-rose-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 cursor-pointer transition-colors"
                  title="清除自定义头像并使用极简默认头像"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>清除头像 (使用极简默认)</span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            {uploadError && (
              <p className="text-[11px] text-rose-500 mt-0.5">{uploadError}</p>
            )}
          </div>

          {/* Custom Avatar URL Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-[#5c67f2]" />
              <span>或输入网络头像 URL</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#5c67f2]"
              />
              <button
                type="button"
                onClick={handleApplyCustomUrl}
                disabled={!customUrl.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
              >
                应用
              </button>
            </div>
          </div>

          {/* Name Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              用户昵称 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="请输入您的专属昵称（如：自律开拓者 / 小木）"
              className="w-full px-4 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#5c67f2] focus:bg-white dark:focus:bg-slate-900 transition-all font-semibold"
            />
          </div>

          {/* Tagline / Motto Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              个性签名 / 身份寄语
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="例如：先锋领航 · 持续精进"
              className="w-full px-4 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#5c67f2] focus:bg-white dark:focus:bg-slate-900 transition-all"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
            >
              保存资料
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
