import * as React from 'react'
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import {
  categoryKeys,
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from './queries'
import type { TaskCategory } from '@/types/pms'
import { PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label, Skeleton } from '@/components/ui/primitives'

const ICON_OPTIONS = [
  'video',
  'file-text',
  'share-2',
  'megaphone',
  'palette',
  'bar-chart-3',
  'code-2',
  'folder',
]

export function CategoriesPage() {
  const { data: categories = [], isLoading } = useCategories()
  const createCat = useCreateCategory()
  const updateCat = useUpdateCategory()
  const deleteCat = useDeleteCategory()

  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<TaskCategory | null>(null)
  const [name, setName] = React.useState('')
  const [color, setColor] = React.useState('#F1582E')
  const [icon, setIcon] = React.useState('folder')

  const openNew = () => {
    setEditing(null)
    setName('')
    setColor('#F1582E')
    setIcon('folder')
    setOpen(true)
  }

  const openEdit = (cat: TaskCategory) => {
    setEditing(cat)
    setName(cat.name)
    setColor(cat.color)
    setIcon(cat.icon || 'folder')
    setOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (editing) {
      await updateCat.mutateAsync({ id: editing.id, name, color, icon })
    } else {
      await createCat.mutateAsync({ name, color, icon })
    }
    setOpen(false)
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Task Categories</h1>
          <p className="text-xs text-muted-foreground">
            Color-coded service lines like Video Creation, Content Creation, and Social Strategy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ModuleRefreshButton queryKeys={[categoryKeys.all]} />
          <Button type="button" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Add Category
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="group">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${cat.color}1C`, color: cat.color }}
                  >
                    <Tag className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">{cat.name}</CardTitle>
                    <p className="text-[11px] text-muted-foreground">
                      Icon: {cat.icon} · {cat.color}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => openEdit(cat)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="hover:text-destructive"
                    onClick={() => deleteCat.mutate(cat.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'New Category'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Video Creation"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-color">Brand Color</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="cat-color"
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-14 p-1 cursor-pointer"
                  />
                  <Input
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cat-icon">Icon Key</Label>
                <select
                  id="cat-icon"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  className="flex h-9 w-full rounded-xl border border-input bg-background/70 px-3 text-sm"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createCat.isPending || updateCat.isPending}
              >
                {editing ? 'Save Category' : 'Create Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
