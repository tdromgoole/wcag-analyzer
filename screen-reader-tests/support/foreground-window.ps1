param([Parameter(Mandatory = $true)][string] $ExpectedTitleBase64, [int] $BrowserProcessId = 0, [switch] $Activate)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class LaboratoryForeground {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int count);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindow callback, IntPtr argument);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
  delegate bool EnumWindow(IntPtr window, IntPtr argument);
  static bool TitleMatches(IntPtr window, string expected) {
    var text = new StringBuilder(4096);
    GetWindowText(window, text, text.Capacity);
    return text.ToString().Contains(expected);
  }
  public static IntPtr Find(string expected, int browserProcessId) {
    IntPtr found = IntPtr.Zero; int matches = 0;
    EnumWindows((window, argument) => {
      uint owner; GetWindowThreadProcessId(window, out owner);
      if (owner == (uint)browserProcessId && IsWindowVisible(window) && TitleMatches(window, expected)) { found = window; matches++; }
      return true;
    }, IntPtr.Zero);
    return matches == 1 ? found : IntPtr.Zero;
  }
  public static bool Matches(string expected, int browserProcessId) {
    var window = GetForegroundWindow(); uint owner; GetWindowThreadProcessId(window, out owner);
    return (browserProcessId == 0 || owner == (uint)browserProcessId) && TitleMatches(window, expected);
  }
  public static bool Activate(IntPtr window) {
    if (window == IntPtr.Zero) return false;
    ShowWindow(window, 9); return SetForegroundWindow(window);
  }
}
'@
$fixtureExpectedTitle = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String($ExpectedTitleBase64))
$fixtureTarget = if ($BrowserProcessId -gt 0) { [LaboratoryForeground]::Find($fixtureExpectedTitle, $BrowserProcessId) } else { [IntPtr]::Zero }
$fixtureActivationRequested = $false
if ($Activate -and $fixtureTarget -ne [IntPtr]::Zero) {
  $fixtureShell = New-Object -ComObject WScript.Shell
  $null = $fixtureShell.AppActivate($BrowserProcessId)
  $fixtureActivationRequested = [LaboratoryForeground]::Activate($fixtureTarget)
}
# Never return the actual desktop window title.
@{ matchesExpectedTitle = [LaboratoryForeground]::Matches($fixtureExpectedTitle, $BrowserProcessId); uniqueTarget = $fixtureTarget -ne [IntPtr]::Zero; activationRequested = $fixtureActivationRequested } | ConvertTo-Json -Compress
