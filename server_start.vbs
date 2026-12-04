Set sh = CreateObject("WScript.Shell")
Set ex = sh.Exec("powershell -NoProfile -ExecutionPolicy Bypass -File ""D:\GEN\MediaNetPlayer\server_start.ps1""")
Do While ex.Status = 0 : WScript.Sleep 200 : Loop
Dim out, tag, msg : out = Trim(ex.StdOut.ReadAll)
Dim p1 : p1 = InStr(out, "|")
If p1 > 0 Then tag = Left(out, p1 - 1) Else tag = out
msg = ""
Select Case tag
Case "ok"      : msg = "Сервер запущено (ПІД " & Mid(out, Len(tag) + 2) & ", порт 8090)."
Case "already" : msg = "Сервер уже працює (ПІД " & Mid(out, Len(tag) + 2) & ") — нічого не робимо."
Case Else      : msg = "Не вдалося запустити сервер (порт 8090 не слухається)."
End Select
MsgBox msg, 64, "Мережевий плеєр — сервер"
