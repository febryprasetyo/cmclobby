import type { Settings } from '../../lib/types';

interface VolumeControlProps {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onTest?: () => void;
}

export const VolumeControl = ({
  settings,
  onSettingsChange,
  onTest,
}: VolumeControlProps) => {
  const updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    onSettingsChange({ ...settings, [key]: value });
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-xl font-bold mb-4 text-gray-800 border-b-2 border-blue-500 pb-2 flex items-center space-x-2">
        <span>🔊</span>
        <span>Volume Control</span>
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Volume Controls */}
        <div className="space-y-4">
          <h3 className="font-semibold text-gray-700">Audio Settings</h3>
          
          {/* Master Volume */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-gray-700 font-medium">Master Volume</label>
              <span className="text-blue-600 font-bold text-lg">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => updateSetting('volume', parseFloat(e.target.value))}
              className="w-full h-3 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
              style={{
                background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${settings.volume * 100}%, #e5e7eb ${settings.volume * 100}%, #e5e7eb 100%)`
              }}
            />
            
            <div className="flex justify-between text-xs text-gray-500">
              <span>0%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Mute Toggle */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <span className="text-2xl">{settings.muted ? '🔇' : '🔊'}</span>
              <div>
                <p className="font-medium text-gray-700">Audio Status</p>
                <p className="text-sm text-gray-500">
                  {settings.muted ? 'Audio is muted' : 'Audio is enabled'}
                </p>
              </div>
            </div>
            
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={!settings.muted}
                onChange={(e) => updateSetting('muted', !e.target.checked)}
                className="sr-only"
              />
              <div className={`w-11 h-6 rounded-full shadow-inner transition-colors ${
                !settings.muted ? 'bg-blue-500' : 'bg-gray-300'
              }`}>
                <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform mt-1 ml-1 ${
                  !settings.muted ? 'translate-x-5' : 'translate-x-0'
                }`}></div>
              </div>
            </label>
          </div>

          {/* Quick Volume Presets */}
          <div className="space-y-2">
            <label className="font-medium text-gray-700 text-sm">Quick Presets</label>
            <div className="grid grid-cols-4 gap-2">
              {[0, 0.3, 0.6, 1.0].map((preset) => (
                <button
                  key={preset}
                  onClick={() => updateSetting('volume', preset)}
                  className={`py-2 px-3 rounded text-sm font-medium transition-colors ${
                    Math.abs(settings.volume - preset) < 0.05
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                  }`}
                >
                  {Math.round(preset * 100)}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Test Controls */}
        <div className="space-y-4">
          <h3 className="font-semibold text-gray-700">Audio Test</h3>
          
          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="font-medium text-blue-800 mb-2">Current Settings</p>
            <div className="space-y-1 text-sm">
              <p>Muted: <span className={`font-semibold ${settings.muted ? 'text-red-600' : 'text-green-600'}`}>
                {settings.muted ? 'YES' : 'NO'}
              </span></p>
              <p>Volume: <span className="font-semibold text-blue-600">{Math.round(settings.volume * 100)}%</span></p>
            </div>
          </div>

          {onTest && (
            <button
              onClick={onTest}
              className="w-full bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
            >
              <span>🎵</span>
              <span>Test Audio (3 seconds)</span>
            </button>
          )}

          <button
            onClick={() => {
              // Force apply settings
              console.log('Force applying volume settings:', settings);
            }}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white py-2 px-4 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
          >
            <span>🔄</span>
            <span>Force Apply to Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
};

