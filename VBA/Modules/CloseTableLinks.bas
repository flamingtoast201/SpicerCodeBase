'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 12/19/2025
' Date Updated: 12/26/2025
'======================================================
' Assign option compare for Module => Close Links
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Declare Public Sub Close Links
'------------------------------------------------------
Public Sub CloseLinks()
'======================================================
' Declare Variable
'------------------------------------------------------
Dim i As Long
Dim mtables As New Collection
'======================================================
Set mtables = ImportFromCSV()
If mtables Is Nothing Then Exit Sub
For i = mtables.Count To 1 Step -1
    On Error Resume Next
    DoCmd.DeleteObject acTable, mtables.item(i)
    mtables.Remove i
    On Error GoTo 0
Next i
Set mtables = Nothing
'======================================================
' End Close Links Sub
'------------------------------------------------------
End Sub
'======================================================
