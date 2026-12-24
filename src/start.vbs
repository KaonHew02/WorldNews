' Opens the app: starts the hidden local server if needed, then shows the app window.
Option Explicit
Dim sh, fs, base, node, url, i, edge, p
Set sh = CreateObject("WScript.Shell") : Set fs = CreateObject("Scripting.FileSystemObject")
base = fs.GetParentFolderName(WScript.ScriptFullName) : sh.CurrentDirectory = base
url = "http://localhost:8790/"
node = "node"
If fs.FileExists(sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe") Then node = """" & sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"""
If Not Up() Then
  sh.Run node & " server.js", 0, False
  For i = 1 To 40
    WScript.Sleep 250
    If Up() Then Exit For
  Next
End If
If WScript.Arguments.Named.Exists("quiet") Then WScript.Quit
edge = ""
For Each p In Array("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe", "%ProgramFiles%\Google\Chrome\Application\chrome.exe")
  If edge = "" And fs.FileExists(sh.ExpandEnvironmentStrings(p)) Then edge = sh.ExpandEnvironmentStrings(p)
Next
If edge <> "" Then
  sh.Run """" & edge & """ --app=" & url & " --window-size=1360,900", 1, False
Else
  sh.Run url
End If
Function Up()
  Dim h : Up = False
  On Error Resume Next
  Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 400, 400, 800, 800
  h.open "GET", url & "wordmark.svg", False : h.send
  If Err.Number = 0 Then If h.status = 200 Then Up = True
  On Error GoTo 0
End Function
