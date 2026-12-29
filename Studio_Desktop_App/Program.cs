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
        private const string AppUrl = "http://127.0.0.1:3080";

        [STAThread]
        static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string serverJs = Path.Combine(baseDir, "Studio_Web_UI", "server.js");
            string profileDir = Path.Combine(baseDir, "System", "AppProfile");

            if (!File.Exists(serverJs))
            {
                MessageBox.Show(
                    "Khong tim thay Studio_Web_UI\\server.js trong thu muc:\n" + baseDir,
                    "MinhPhe studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            Directory.CreateDirectory(profileDir);
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Local"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Roaming"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Temp"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Logs"));

            Process nodeProc = null;
            bool startedServerHere = false;

            if (!IsServerOnline())
            {
                nodeProc = StartLocalServer(baseDir, serverJs);
                startedServerHere = (nodeProc != null);
                if (!WaitForServer(8000))
                {
                    MessageBox.Show(
                        "Khong the khoi dong may chu cuc bo Node.js (hay dam bao may da cai Node.js).",
                        "MinhPhe studio",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    TryKill(nodeProc);
                    return;
                }
            }

            string browserExe = FindBrowserExecutable();
            if (string.IsNullOrEmpty(browserExe))
            {
                // Fallback to default browser if neither Edge nor Chrome exists
                Process.Start(new ProcessStartInfo(AppUrl) { UseShellExecute = true });
                return;
            }

            string args = string.Format(
                "--app={0} --user-data-dir=\"{1}\" --window-size=1440,880 --no-first-run --no-default-browser-check --disable-features=msEdgeSidebarV2",
                AppUrl,
                profileDir
            );

            Process appProc = Process.Start(new ProcessStartInfo
            {
                FileName = browserExe,
                Arguments = args,
                WorkingDirectory = baseDir,
                UseShellExecute = false
            });

            if (appProc != null)
            {
                appProc.WaitForExit();
            }

            // Window closed -> Shut down local AI backend & Ollama to free 100% RAM and RTX 5060 VRAM
            RequestGracefulShutdown();
            Thread.Sleep(450);

            if (startedServerHere && nodeProc != null && !nodeProc.HasExited)
            {
                TryKill(nodeProc);
            }
        }

        private static Process StartLocalServer(string baseDir, string serverJs)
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

            try
            {
                return Process.Start(psi);
            }
            catch
            {
                return null;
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
                var req = (HttpWebRequest)WebRequest.Create(AppUrl + "/api/status");
                req.Method = "GET";
                req.Timeout = 800;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static bool WaitForServer(int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (IsServerOnline()) return true;
                Thread.Sleep(150);
            }
            return false;
        }

        private static void RequestGracefulShutdown()
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(AppUrl + "/api/shutdown");
                req.Method = "POST";
                req.ContentLength = 0;
                req.Timeout = 2500;
                using (var resp = (HttpWebResponse)req.GetResponse()) { }
            }
            catch
            {
                // Fallback kill if server already exited
                try
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = "taskkill.exe",
                        Arguments = "/F /IM ollama.exe /IM ollama_llama_server.exe /IM sd-cli.exe",
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        WindowStyle = ProcessWindowStyle.Hidden
                    });
                }
                catch { }
            }
        }

        private static void TryKill(Process p)
        {
            try { if (p != null && !p.HasExited) p.Kill(); } catch { }
        }
    }
}
