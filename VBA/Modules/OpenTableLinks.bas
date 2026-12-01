'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 11/25/2025
' Date Updated: 01/08/2026
'======================================================
' Assign option compare for Module => Add To Close
'======================================================
Option Compare Database
Option Explicit
'======================================================
' Declare Add to Close Function
'------------------------------------------------------
Public Function AddToClose(tblName As String, iter As Integer)
    Dim LoadForm As Access.Form
    Set LoadForm = Forms("Loading")
    LoadForm.Controls("LoadingItem").Caption = tblName
    OpenTables.add tblName, Key:=tblName
    On Error GoTo ErrorHandler
Exit Function
ErrorHandler:
 Select Case Err.Number
 Case 94
    MsgBox "The entry already exists and cannot be loaded again!", 0, "Load Error"
    Err.Clear
 End Select
'======================================================
' End of Add to Close Function
'------------------------------------------------------
End Function
'======================================================
