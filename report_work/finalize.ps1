$ErrorActionPreference = "Stop"
$docx = "C:\Users\lenovo\OneDrive\Desktop\bashabondhu\bb\report_work\BashaBondhu_Final_Report.docx"
$pdf  = "C:\Users\lenovo\OneDrive\Desktop\bashabondhu\bb\report_work\BashaBondhu_Final_Report.pdf"

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
    $doc = $word.Documents.Open($docx)
    foreach ($i in 1..3) {
        $doc.Fields.Update() | Out-Null
        foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
        foreach ($tof in $doc.TablesOfFigures) { $tof.Update() }
        $doc.Repaginate()
    }
    $doc.Save()
    $doc.ExportAsFixedFormat($pdf, 17, $false, 0, 0, 0, 0, 0, $true, $true, 0)
    $pages = $doc.ComputeStatistics(2)
    $words = $doc.ComputeStatistics(0)
    Write-Output "PAGES=$pages WORDS=$words"
    $doc.Close($false)
} finally {
    $word.Quit()
}
Write-Output "PDF_OK"
