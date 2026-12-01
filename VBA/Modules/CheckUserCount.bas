'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 01/19/2026
' Date Updated: 01/19/2026
'======================================================
' Assign option compare for Module => Check User Count
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Event Handler, Check User Count Public Function
'======================================================
Public Function CheckUserCount()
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
CheckUserCount = userCount
Set rs = Nothing
'======================================================
' End Event Handler, Check User Count Public Function
'------------------------------------------------------
End Function
'======================================================
