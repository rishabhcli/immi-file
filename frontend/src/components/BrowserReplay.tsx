"use client";

import { useState, useEffect } from "react";
import { ExternalLink, Play, Monitor, AlertCircle, Loader2, RefreshCw, Maximize2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface BrowserReplayProps {
  laminarTraceId?: string;
  browserSessionUrl?: string;
  isActive: boolean;
  onExpand?: () => void;
}

export function BrowserReplay({
  laminarTraceId,
  browserSessionUrl,
  isActive,
  onExpand,
}: BrowserReplayProps) {
  const { t } = useLanguage();
  const [connectionTime, setConnectionTime] = useState(0);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [errorUrl, setErrorUrl] = useState<string | null>(null);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && !browserSessionUrl) {
      interval = setInterval(() => {
        setConnectionTime((prev) => prev + 1);
      }, 1000);
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConnectionTime(0);
    }
    return () => clearInterval(interval);
  }, [isActive, browserSessionUrl]);

  const showTimeoutError = isActive && !browserSessionUrl && connectionTime > 45;
  const iframeLoaded = !!browserSessionUrl && loadedUrl === browserSessionUrl;
  const iframeError = !!browserSessionUrl && errorUrl === browserSessionUrl;

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <div className="border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4 text-gray-500" />
          <h3 className="text-sm font-medium text-gray-900">
            {t("browser.liveView")}
          </h3>
          {isActive && browserSessionUrl && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.5)]" />
              </span>
              {t("browser.live")}
            </span>
          )}
          {isActive && !browserSessionUrl && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-amber-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              {t("browser.connecting")}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onExpand && (
            <button
              onClick={onExpand}
              className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-brand-600 font-medium transition-colors"
              title="Expand browser"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
          {browserSessionUrl && (
            <a
              href={browserSessionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-brand-600 hover:text-brand-700 font-medium"
            >
              <ExternalLink className="h-3 w-3" />
              {t("browser.openTab")}
            </a>
          )}
          {laminarTraceId && (
            <a
              href={`https://app.lmnr.ai/traces/${laminarTraceId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-brand-600 hover:text-brand-700 font-medium"
            >
              <ExternalLink className="h-3 w-3" />
              {t("browser.viewTrace")}
            </a>
          )}
        </div>
      </div>

      <div className="aspect-video bg-gray-900 flex items-center justify-center relative">
        {browserSessionUrl ? (
          <>
            {/* Loading overlay while iframe loads */}
            {!iframeLoaded && !iframeError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gray-900">
                <Loader2 className="h-8 w-8 text-brand-400 animate-spin mb-3" />
                <p className="text-sm text-gray-400">{t("browser.loadingStream")}</p>
              </div>
            )}
            {iframeError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gray-900">
                <AlertCircle className="h-8 w-8 text-amber-400 mb-3" />
                <p className="text-sm text-gray-400 mb-2">{t("browser.streamLoading")}</p>
                <a
                  href={browserSessionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  {t("browser.openNewTab")}
                </a>
              </div>
            )}
            <iframe
              key={browserSessionUrl}
              src={browserSessionUrl}
              className="w-full h-full border-none"
              title={t("browser.sessionTitle")}
              allow="autoplay; clipboard-write"
              onLoad={() => {
                setLoadedUrl(browserSessionUrl);
                setErrorUrl(null);
              }}
              onError={() => {
                setErrorUrl(browserSessionUrl);
                setLoadedUrl(null);
              }}
            />
          </>
        ) : (
          <div className="text-center px-6 max-w-md">
            {showTimeoutError ? (
              <>
                <div className="h-16 w-16 rounded-2xl bg-red-900/30 flex items-center justify-center mx-auto mb-3 border border-red-800/50">
                  <AlertCircle className="h-8 w-8 text-red-500" />
                </div>
                <p className="text-sm font-medium text-red-400 mb-1">
                  {t("browser.streamErrorTitle")}
                </p>
                <p className="text-xs text-gray-400 mb-3">
                  {t("browser.streamErrorBody")}
                </p>
                <button
                  onClick={() => setConnectionTime(0)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  <RefreshCw className="h-3 w-3" />
                  {t("browser.retryConnection")}
                </button>
              </>
            ) : (
              <>
                <div className="h-16 w-16 rounded-2xl bg-gray-800 flex items-center justify-center mx-auto mb-3">
                  {isActive ? (
                    <Loader2 className="h-8 w-8 text-brand-400 animate-spin" />
                  ) : (
                    <Play className="h-8 w-8 text-gray-400" />
                  )}
                </div>
                <p className="text-sm text-gray-400 mb-1">
                  {isActive
                    ? t("browser.startingCloud")
                    : t("browser.startToSeeAgent")}
                </p>
                {isActive && (
                  <p className="text-xs text-gray-500">
                    {t("browser.provisioning", { seconds: String(connectionTime) })}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
