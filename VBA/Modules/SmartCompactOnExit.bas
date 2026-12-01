'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 01/19/2026
' Date Updated: 01/19/2026
'======================================================
' Assign option compare for Module => Smart Compact Ex
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Event Handler, Smart Compact On Exit Public Sub
'======================================================
Public Sub SmartCompactOnExit()
'------------------------------------------------------
Dim cn As Object
Dim rs As Object
Dim userCount As Integer
Set cn = CurrentProject.Connection
Set rs = cn.OpenSchema(-1, , "{947bb102-5d43-11d1-bdbf-00c04fb92675}")
Do While Not rs.EOF
    If rs.Fields("CONNECTED") = True Then
        userCount = userCount + 1
    End If
    rs.MoveNext
Loop
rs.Close
If userCount <= 1 Then
    Application.SetOption "Auto Compact", True
    'MsgBox "Compact On"
Else
    Application.SetOption "Auto Compact", False
    'MsgBox "Compact Off"
End If
Set rs = Nothing
'======================================================
' End Event Handler, Smart Compact On Exit Public Sub
'------------------------------------------------------
End Sub
'======================================================
