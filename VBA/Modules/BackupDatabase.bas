'======================================================
' LSCF Preventative Maintenance and Lock Index Database
'======================================================
' Developer: Spicer, Alexander C
'------------------------------------------------------
' Date Created: 02/13/2026
' Date Updated: 02/13/2026
'======================================================
' Assign option compare for Form => Main Menu
Option Compare Database
Option Explicit
'======================================================
' Function, Backup Database
'======================================================
Public Sub BackupDatabase()
' Open Settings Form Hidden
DoCmd.OpenForm "SettingsForm", acNormal, , , , acHidden

Dim filePathSource As String
Dim fileNameSource As String
Dim finalPathSource As String

Dim filePathCopy As String
Dim fileNameCopy As String
Dim finalPathCopy As String

Dim fso As Object
Dim backupFolder As String
Dim f As Object
Dim daysToKeep As Integer
'======================================================
Set fso = CreateObject("Scripting.FileSystemObject")

filePathSource = Forms("SettingsForm").Input_SourceFilePath
fileNameSource = Forms("SettingsForm").Input_SourceFileName

filePathCopy = Forms("SettingsForm").Input_BackupFilePath
fileNameCopy = Forms("SettingsForm").Input_BackupFileName

finalPathSource = filePathSource & fileNameSource & ".accdb"
finalPathCopy = filePathCopy & fileNameCopy & Format(Now(), "yyyy-mm-dd_hhnn") & ".accdb"

daysToKeep = Forms("SettingsForm").Input_BackupKeep
' Close Settings Form Hidden
DoCmd.Close acForm, "SettingsForm"

'======================================================
' Backup Database
'------------------------------------------------------
' Backup the Database
fso.CopyFile finalPathSource, finalPathCopy, True
'======================================================
' Clean Up Backups
'------------------------------------------------------
' Loop through files in the backup folder
For Each f In fso.GetFolder(filePathCopy).Files
    'MsgBox "Checking File: " & f
    If DateDiff("d", f.DateLastModified, Now) > daysToKeep And _
       fso.GetExtensionName(f.Name) = "accdb" Then
        f.delete True
    End If
Next f
'======================================================
End Sub
'======================================================
' End of Function Backup Database
'======================================================
