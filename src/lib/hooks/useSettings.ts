import { useState, useEffect, useCallback } from 'react';
import type { Settings } from '../types';
import { apiService } from '../services/api';
import { DEFAULT_SETTINGS } from '../constants';

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Load settings
  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiService.getSettings();
      if (response.success && response.data) {
        setSettings(response.data);
      } else {
        setSettings(DEFAULT_SETTINGS);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
      setSettings(DEFAULT_SETTINGS);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save settings
  const saveSettings = useCallback(async (newSettings: Settings): Promise<boolean> => {
    setIsSaving(true);
    try {
      const response = await apiService.saveSettings(newSettings);
      if (response.success) {
        setSettings(newSettings);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to save settings:', error);
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Update individual setting
  const updateSetting = useCallback(<K extends keyof Settings>(
    key: K,
    value: Settings[K]
  ) => {
    if (!settings) return;
    
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
  }, [settings]);

  // Reset to defaults
  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return {
    settings,
    isLoading,
    isSaving,
    saveSettings,
    updateSetting,
    resetSettings,
    reloadSettings: loadSettings,
  };
};
