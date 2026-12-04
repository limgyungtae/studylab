# Syntax-check JavaScript files with Windows' built-in Chakra engine (no Node needed).
# Usage: powershell -ExecutionPolicy Bypass -File tools\check-js.ps1 [file ...]
# With no arguments it checks every .js file under docs\assets. Exit code 1 if any file fails to parse.
param([string[]]$Paths)

$cs = @'
using System; using System.Runtime.InteropServices;
public static class ChakraSyntax {
  [DllImport("chakra.dll")] static extern int JsCreateRuntime(int attrs, IntPtr cb, out IntPtr rt);
  [DllImport("chakra.dll")] static extern int JsCreateContext(IntPtr rt, out IntPtr ctx);
  [DllImport("chakra.dll")] static extern int JsSetCurrentContext(IntPtr ctx);
  [DllImport("chakra.dll", CharSet=CharSet.Unicode)] static extern int JsParseScript(string script, IntPtr ctx, string url, out IntPtr result);
  [DllImport("chakra.dll")] static extern int JsGetAndClearException(out IntPtr ex);
  [DllImport("chakra.dll")] static extern int JsConvertValueToString(IntPtr v, out IntPtr s);
  [DllImport("chakra.dll")] static extern int JsStringToPointer(IntPtr v, out IntPtr p, out UIntPtr len);
  static bool ready; static IntPtr rt, ctx;
  public static string Check(string src, string name) {
    if (!ready) { JsCreateRuntime(0, IntPtr.Zero, out rt); JsCreateContext(rt, out ctx); JsSetCurrentContext(ctx); ready = true; }
    IntPtr res;
    int e = JsParseScript(src, IntPtr.Zero, name, out res);
    if (e == 0) return null;
    IntPtr ex, s, p; UIntPtr len;
    JsGetAndClearException(out ex); JsConvertValueToString(ex, out s); JsStringToPointer(s, out p, out len);
    return Marshal.PtrToStringUni(p, (int)len.ToUInt32());
  }
}
'@
if (-not ("ChakraSyntax" -as [type])) { Add-Type -TypeDefinition $cs }

$root = Split-Path -Parent $PSScriptRoot
if (-not $Paths -or $Paths.Count -eq 0) {
  $Paths = Get-ChildItem -Path (Join-Path $root "docs\assets") -Recurse -Filter *.js | ForEach-Object { $_.FullName }
}
$failed = 0
foreach ($p in $Paths) {
  $src = [IO.File]::ReadAllText((Resolve-Path $p))
  $err = [ChakraSyntax]::Check($src, [IO.Path]::GetFileName($p))
  if ($err) { $failed++; "FAIL  $p  $err" } else { "OK    $p" }
}
if ($failed) { exit 1 }
