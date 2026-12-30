using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

namespace MinhPheStudioLauncher
{
    static class Program
    {
        private const string FallbackAppUrl = "http://127.0.0.1:3080";

        [STAThread]
        static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string electronExe = Path.Combine(baseDir, "Antigravity_IDE", "node_modules", "electron", "dist", "electron.exe");
            string ideDir = Path.Combine(baseDir, "Antigravity_IDE");
            string builtMain = Path.Combine(ideDir, "dist-electron", "main", "main.js");

            EnsureIsolatedDirs(baseDir);

            // Primary mode: launch full Electron Antigravity IDE clone
            if (File.Exists(electronExe) && File.Exists(builtMain))
            {
                var psi = new ProcessStartInfo
                {
                    FileName = electronExe,
                    Arguments = "\"" + ideDir + "\"",
                    WorkingDirectory = ideDir,
                    UseShellExecute = false
                };
                ApplyIsolatedEnv(psi, baseDir);

                Process ideProc = Process.Start(psi);
                if (ideProc != null)
                {
                    ideProc.WaitForExit();
                }

                // Ensure any lingering AI / GPU processes spawned during session are cleaned up
                CleanupAiProcesses();
                return;
            }

            // Fallback mode: legacy Studio_Web_UI server if Electron build is missing
            LaunchLegacyWebStudio(baseDir);
        }

        private static void EnsureIsolatedDirs(string baseDir)
        {
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Local"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Roaming"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Temp"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Logs"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "ElectronData", "screenshots"));
            Directory.CreateDirectory(Path.Combine(baseDir, "Projects"));
        }

        private static void ApplyIsolatedEnv(ProcessStartInfo psi, string baseDir)
        {
            string homeDir = Path.Combine(baseDir, "System", "Home");
            string tempDir = Path.Combine(baseDir, "System", "Temp");
            psi.EnvironmentVariables["USERPROFILE"] = homeDir;
            psi.EnvironmentVariables["HOMEDRIVE"] = Path.GetPathRoot(baseDir).TrimEnd('\\');
            psi.EnvironmentVariables["HOMEPATH"] = homeDir.Substring(2);
            psi.EnvironmentVariables["LOCALAPPDATA"] = Path.Combine(homeDir, "AppData", "Local");
            psi.EnvironmentVariables["APPDATA"] = Path.Combine(homeDir, "AppData", "Roaming");
            psi.EnvironmentVariables["TEMP"] = tempDir;
            psi.EnvironmentVariables["TMP"] = tempDir;
            psi.EnvironmentVariables["OLLAMA_MODELS"] = Path.Combine(baseDir, "Kho_Du_Lieu_Models");
            psi.EnvironmentVariables["OLLAMA_HOST"] = "127.0.0.1:11434";
        }

        private static void LaunchLegacyWebStudio(string baseDir)
        {
            string serverJs = Path.Combine(baseDir, "Studio_Web_UI", "server.js");
            string profileDir = Path.Combine(baseDir, "System", "AppProfile");
            if (!File.Exists(serverJs))
            {
                MessageBox.Show(
                    "Khong tim thay Antigravity_IDE hoac Studio_Web_UI\\server.js trong:\n" + baseDir,
                    "MinhPhe studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }
            Directory.CreateDirectory(profileDir);

            Process nodeProc = null;
            bool startedHere = false;
            if (!IsServerOnline())
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "node.exe",
                    Arguments = "\"" + serverJs + "\"",
                    WorkingDirectory = baseDir,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                ApplyIsolatedEnv(psi, baseDir);
                nodeProc = Process.Start(psi);
                startedHere = (nodeProc != null);
                WaitForServer(8000);
            }

            string browserExe = FindBrowserExecutable();
            if (string.IsNullOrEmpty(browserExe))
            {
                Process.Start(new ProcessStartInfo(FallbackAppUrl) { UseShellExecute = true });
                return;
            }

            Process appProc = Process.Start(new ProcessStartInfo
            {
                FileName = browserExe,
                Arguments = string.Format(
                    "--app={0} --user-data-dir=\"{1}\" --window-size=1440,880 --no-first-run --no-default-browser-check",
                    FallbackAppUrl,
                    profileDir
                ),
                WorkingDirectory = baseDir,
                UseShellExecute = false
            });
            if (appProc != null) appProc.WaitForExit();

            RequestGracefulShutdown();
            Thread.Sleep(400);
            if (startedHere && nodeProc != null && !nodeProc.HasExited)
            {
                try { nodeProc.Kill(); } catch { }
            }
        }

        private static string FindBrowserExecutable()
        {
            string[] candidates = new[]
            {
                @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
            };
            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }
            return null;
        }

        private static bool IsServerOnline()
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(FallbackAppUrl + "/api/status");
                req.Method = "GET";
                req.Timeout = 800;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch { return false; }
        }

        private static void WaitForServer(int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (IsServerOnline()) return;
                Thread.Sleep(150);
            }
        }

        private static void RequestGracefulShutdown()
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(FallbackAppUrl + "/api/shutdown");
                req.Method = "POST";
                req.ContentLength = 0;
                req.Timeout = 2000;
                using (var resp = (HttpWebResponse)req.GetResponse()) { }
            }
            catch { CleanupAiProcesses(); }
        }

        private static void CleanupAiProcesses()
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = "taskkill.exe",
                    Arguments = "/F /IM ollama_llama_server.exe /IM sd-cli.exe",
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                });
            }
            catch { }
        }
    }
}
