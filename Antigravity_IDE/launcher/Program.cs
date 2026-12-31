using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace MinhPheStudioLauncher
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string ideDir = Path.Combine(baseDir, "Antigravity_IDE");
            string electronExe = Path.Combine(ideDir, "node_modules", "electron", "dist", "electron.exe");
            string builtMain = Path.Combine(ideDir, "dist-electron", "main", "main.js");

            EnsureIsolatedDirs(baseDir);

            if (!File.Exists(electronExe) || !File.Exists(builtMain))
            {
                MessageBox.Show(
                    "Khong tim thay ban build Antigravity_IDE.\nHay chay CAI_DAT_TU_DONG.bat hoac 'npm run build' trong thu muc Antigravity_IDE.",
                    "MinhPhe studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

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

            CleanupAiProcesses();
        }

        private static void EnsureIsolatedDirs(string baseDir)
        {
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Local"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Home", "AppData", "Roaming"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Temp"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "Logs"));
            Directory.CreateDirectory(Path.Combine(baseDir, "System", "ElectronData", "screenshots"));
            Directory.CreateDirectory(Path.Combine(baseDir, "Projects", "Generated_Images"));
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
            psi.EnvironmentVariables["OLLAMA_NUM_PARALLEL"] = "2";
            psi.EnvironmentVariables["OLLAMA_MAX_LOADED_MODELS"] = "2";
            psi.EnvironmentVariables["OLLAMA_CONTEXT_LENGTH"] = "16384";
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
