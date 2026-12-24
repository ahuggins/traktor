import {Badge} from '@/components/ui/badge'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {Run, useSkipped} from '@/runs'

const SHOWN = 200

/** Each listing that was left out, and why */
export function SkippedTable({run}: {run: Run}) {
  const skipped = useSkipped(run)
  const total = run.listings.found - run.listings.saved
  if (total === 0) return <p className="text-muted-foreground">Nothing has been skipped.</p>
  if (!skipped) return <p className="text-muted-foreground">Loading…</p>

  const unrecorded = total - skipped.length
  const show = (value: unknown) => (value === null ? 'none' : String(value))

  return (
    <div className="space-y-2">
      {unrecorded > 0 && <p className="text-muted-foreground">{unrecorded} skipped before reasons were recorded.</p>}
      {skipped.length > 0 && (
        <div className="max-h-72 overflow-auto">
          <Table className="table-fixed">
            <colgroup><col className="w-[24%]" /><col className="w-[9%]" /><col className="w-[25%]" /><col /></colgroup>
            <TableHeader>
              <TableRow>{['Listing', 'Page', 'Why', 'Compared with the saved one'].map(name => <TableHead key={name}>{name}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {skipped.slice(-SHOWN).reverse().map((record, index) => (
                <TableRow key={index} className="align-top *:align-top *:break-words *:whitespace-normal">
                  <TableCell>
                    {record.listing.title}
                    <span className="block text-muted-foreground">{record.listing.price_text ?? 'No price'}</span>
                  </TableCell>
                  <TableCell>{record.page}</TableCell>
                  <TableCell>
                    Already saved{record.first_page ? ` from page ${record.first_page}` : ''}
                    <span className="block text-muted-foreground">{record.matched_on}</span>
                  </TableCell>
                  <TableCell>
                    {record.differences.length === 0 ? (
                      <Badge variant="outline">Identical</Badge>
                    ) : (
                      record.differences.map(difference => (
                        <span key={difference.field} className="block">
                          <b>{difference.field}:</b> {show(difference.saved)} saved, {show(difference.skipped)} skipped
                        </span>
                      ))
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {skipped.length > SHOWN && <p className="text-muted-foreground">Showing the latest {SHOWN}. All are in skipped.jsonl.</p>}
    </div>
  )
}
