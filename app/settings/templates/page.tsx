'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Plus, Edit2, Trash2, Loader2, Star, Tag, FileText } from 'lucide-react'
import Link from 'next/link'

const templateSchema = z.object({
  template_name: z.string().min(1, 'Template name is required'),
  server_ip: z.string().regex(
    /^(\d{1,3}\.){3}\d{1,3}$/,
    'Invalid IP address format'
  ),
  is_default: z.boolean().default(false),
})

type TemplateFormData = z.infer<typeof templateSchema>

interface CPanelTemplate {
  id: string
  template_name: string
  server_ip: string
  is_default: boolean
  created_at: string
  updated_at: string
}

async function fetchTemplates(): Promise<CPanelTemplate[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/templates', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch templates')
  const data = await res.json()
  return data.templates || []
}

export default function TemplatesPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: templates, isLoading } = useQuery({
    queryKey: ['cpanel-templates'],
    queryFn: fetchTemplates,
    staleTime: 10 * 60 * 1000, // 10 minutes - templates don't change often
    gcTime: 30 * 60 * 1000, // 30 minutes
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<TemplateFormData>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      is_default: false,
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: TemplateFormData) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || 'Failed to create template')
      }
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cpanel-templates'] })
      reset()
      setShowForm(false)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: TemplateFormData }) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch(`/api/templates/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || 'Failed to update template')
      }
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cpanel-templates'] })
      reset()
      setEditingId(null)
      setShowForm(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch(`/api/templates/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (!res.ok) {
        const result = await res.json()
        throw new Error(result.error || 'Failed to delete template')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cpanel-templates'] })
    },
  })

  const handleEdit = (template: CPanelTemplate) => {
    setValue('template_name', template.template_name)
    setValue('server_ip', template.server_ip)
    setValue('is_default', template.is_default)
    setEditingId(template.id)
    setShowForm(true)
  }

  const handleCancel = () => {
    reset()
    setEditingId(null)
    setShowForm(false)
  }

  const onSubmit = (data: TemplateFormData) => {
    if (editingId) {
      updateMutation.mutate({ id: editingId, data })
    } else {
      createMutation.mutate(data)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen p-8">
        <div className="max-w-4xl mx-auto">
          <p>Loading templates...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <Link href="/">
          <Button variant="ghost" className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home
          </Button>
        </Link>

        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>cPanel Server IP Templates</CardTitle>
                <CardDescription>
                  Manage templates for quick domain setup
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Link href="/settings/brand-rules">
                  <Button variant="outline" size="sm">
                    <Tag className="mr-2 h-4 w-4" />
                    Brand Rules
                  </Button>
                </Link>
                <Link href="/settings/logs">
                  <Button variant="outline" size="sm">
                    <FileText className="mr-2 h-4 w-4" />
                    Activity Logs
                  </Button>
                </Link>
              </div>
              {!showForm && (
                <Button onClick={() => setShowForm(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Template
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {showForm && (
              <form onSubmit={handleSubmit(onSubmit)} className="mb-6 p-4 border rounded-lg space-y-4">
                <div>
                  <label htmlFor="template_name" className="block text-sm font-medium mb-2">
                    Template Name *
                  </label>
                  <Input
                    id="template_name"
                    {...register('template_name')}
                    placeholder="e.g., pikumi 1"
                  />
                  {errors.template_name && (
                    <p className="text-sm text-red-500 mt-1">{errors.template_name.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="server_ip" className="block text-sm font-medium mb-2">
                    Server IP *
                  </label>
                  <Input
                    id="server_ip"
                    {...register('server_ip')}
                    placeholder="192.168.1.1"
                  />
                  {errors.server_ip && (
                    <p className="text-sm text-red-500 mt-1">{errors.server_ip.message}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_default"
                    {...register('is_default')}
                    className="h-4 w-4"
                  />
                  <label htmlFor="is_default" className="text-sm">
                    Set as default template
                  </label>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancel}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    className="flex-1"
                  >
                    {(createMutation.isPending || updateMutation.isPending) ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : editingId ? (
                      'Update Template'
                    ) : (
                      'Create Template'
                    )}
                  </Button>
                </div>
              </form>
            )}

            {templates && templates.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No templates yet. Create your first template to get started.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {templates?.map((template) => (
                  <div
                    key={template.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{template.template_name}</h3>
                        {template.is_default && (
                          <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground font-mono">
                        {template.server_ip}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(template)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Delete template "${template.template_name}"?`)) {
                            deleteMutation.mutate(template.id)
                          }
                        }}
                        disabled={deleteMutation.isPending}
                      >
                        {deleteMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

