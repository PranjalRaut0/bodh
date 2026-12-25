
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activity": {
                  Row: {
                    "actor_id": string | null,"contribution_id": string,"created_at": string,"data": NonNullable<Json>,"id": number,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"contribution_id": string,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"kind": string
                  }
                  Update: {
                    "actor_id"?: string | null,"contribution_id"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    }
                  ]
                },"affiliations": {
                  Row: {
                    "created_at": string,"id": string,"member_id": string,"organisation": string,"role": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"member_id": string,"organisation": string,"role"?: string,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"member_id"?: string,"organisation"?: string,"role"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "affiliations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "contribution_id": string,"created_at": string,"filename": string,"id": string,"mime_type": string,"size": number,"storage_path": string,"uploader_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"filename": string,"id"?: string,"mime_type": string,"size": number,"storage_path": string,"uploader_id"?: string | null
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"filename"?: string,"id"?: string,"mime_type"?: string,"size"?: number,"storage_path"?: string,"uploader_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_uploader_id_fkey"
      columns: ["uploader_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"body": string,"contribution_id": string,"created_at": string,"deleted_at": string | null,"hidden_at": string | null,"id": string,"parent_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"contribution_id": string,"created_at"?: string,"deleted_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"parent_id"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"contribution_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"parent_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    }
                  ]
                },"contribution_members": {
                  Row: {
                    "can_edit": boolean,"contribution_id": string,"created_at": string,"credit": string,"has_access": boolean,"is_author": boolean,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "can_edit"?: boolean,"contribution_id": string,"created_at"?: string,"credit"?: string,"has_access"?: boolean,"is_author"?: boolean,"member_id": string
                  }
                  Update: {
                    "can_edit"?: boolean,"contribution_id"?: string,"created_at"?: string,"credit"?: string,"has_access"?: boolean,"is_author"?: boolean,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contribution_members_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contribution_members_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contribution_versions": {
                  Row: {
                    "author_id": string | null,"body": string,"contribution_id": string,"created_at": string,"details": NonNullable<Json>,"question": string,"refs": (string)[],"title": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"contribution_id": string,"created_at"?: string,"details": NonNullable<Json>,"question": string,"refs": (string)[],"title": string,"version": number
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"contribution_id"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"question"?: string,"refs"?: (string)[],"title"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "contribution_versions_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contribution_versions_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    }
                  ]
                },"contributions": {
                  Row: {
                    "body": string,"created_at": string,"creator_id": string,"details": NonNullable<Json>,"fields": (string)[],"hidden_at": string | null,"id": string,"published_at": string | null,"question": string,"refs": (string)[],"search": unknown,"seeking": string,"status": Database["public"]['Enums']["contribution_status"],"tags": (string)[],"title": string,"type": Database["public"]['Enums']["contribution_type"],"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"creator_id": string,"details"?: NonNullable<Json>,"fields"?: (string)[],"hidden_at"?: string | null,"id"?: string,"published_at"?: string | null,"question"?: string,"refs"?: (string)[],"search"?: never,"seeking"?: string,"status"?: Database["public"]['Enums']["contribution_status"],"tags"?: (string)[],"title": string,"type": Database["public"]['Enums']["contribution_type"],"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"creator_id"?: string,"details"?: NonNullable<Json>,"fields"?: (string)[],"hidden_at"?: string | null,"id"?: string,"published_at"?: string | null,"question"?: string,"refs"?: (string)[],"search"?: never,"seeking"?: string,"status"?: Database["public"]['Enums']["contribution_status"],"tags"?: (string)[],"title"?: string,"type"?: Database["public"]['Enums']["contribution_type"],"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "contributions_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"kind": string,"member_id": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"kind": string,"member_id": string,"value": string
                  }
                  Update: {
                    "created_at"?: string,"kind"?: string,"member_id"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "contribution_id": string,"created_at": string,"decided_at": string | null,"id": string,"inviter_id": string,"member_id": string,"role": Database["public"]['Enums']["project_role"],"status": Database["public"]['Enums']["request_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inviter_id": string,"member_id": string,"role"?: Database["public"]['Enums']["project_role"],"status"?: Database["public"]['Enums']["request_status"]
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inviter_id"?: string,"member_id"?: string,"role"?: Database["public"]['Enums']["project_role"],"status"?: Database["public"]['Enums']["request_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_inviter_id_fkey"
      columns: ["inviter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"join_requests": {
                  Row: {
                    "contribution_id": string,"created_at": string,"decided_at": string | null,"id": string,"member_id": string,"message": string,"status": Database["public"]['Enums']["request_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"member_id": string,"message"?: string,"status"?: Database["public"]['Enums']["request_status"]
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"member_id"?: string,"message"?: string,"status"?: Database["public"]['Enums']["request_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "join_requests_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "join_requests_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"mentions": {
                  Row: {
                    "comment_id": string,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id": string,"member_id": string
                  }
                  Update: {
                    "comment_id"?: string,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mentions_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mentions_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"milestones": {
                  Row: {
                    "created_at": string,"done": boolean,"id": string,"project_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"project_id": string,"title": string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"project_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "milestones_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["contribution_id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"kind": string,"owner_id": string,"title": string,"updated_at": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"kind": string,"owner_id": string,"title": string,"updated_at"?: string,"url"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"owner_id"?: string,"title"?: string,"updated_at"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"comment_id": string | null,"contribution_id": string | null,"created_at": string,"data": NonNullable<Json>,"group_key": string | null,"id": number,"kind": string,"member_id": string,"read_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"comment_id"?: string | null,"contribution_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"group_key"?: string | null,"id"?: never,"kind": string,"member_id": string,"read_at"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"comment_id"?: string | null,"contribution_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"group_key"?: string | null,"id"?: never,"kind"?: string,"member_id"?: string,"read_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_type": Database["public"]['Enums']["account_type"],"bio": string,"created_at": string,"current_work": string,"handle": string,"hidden_fields": (string)[],"id": string,"interests": (string)[],"is_moderator": boolean,"links": NonNullable<Json>,"name": string,"skills": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"bio"?: string,"created_at"?: string,"current_work"?: string,"handle": string,"hidden_fields"?: (string)[],"id": string,"interests"?: (string)[],"is_moderator"?: boolean,"links"?: NonNullable<Json>,"name": string,"skills"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"bio"?: string,"created_at"?: string,"current_work"?: string,"handle"?: string,"hidden_fields"?: (string)[],"id"?: string,"interests"?: (string)[],"is_moderator"?: boolean,"links"?: NonNullable<Json>,"name"?: string,"skills"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_entries": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"id": string,"kind": string,"project_id": string,"title": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": string,"project_id": string,"title": string,"url"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: string,"project_id"?: string,"title"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_entries_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["contribution_id"]
    }
                  ]
                },"project_members": {
                  Row: {
                    "created_at": string,"member_id": string,"project_id": string,"role": Database["public"]['Enums']["project_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"member_id": string,"project_id": string,"role": Database["public"]['Enums']["project_role"]
                  }
                  Update: {
                    "created_at"?: string,"member_id"?: string,"project_id"?: string,"role"?: Database["public"]['Enums']["project_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_members_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_members_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "contribution_id": string,"created_at": string,"objective": string,"origin_contribution_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"objective"?: string,"origin_contribution_id"?: string | null
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"objective"?: string,"origin_contribution_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: true
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_origin_contribution_id_fkey"
      columns: ["origin_contribution_id"]
isOneToOne: true
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "comment_id": string | null,"contribution_id": string,"created_at": string,"id": number,"kind": string,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"contribution_id": string,"created_at"?: string,"id"?: never,"kind": string,"member_id": string
                  }
                  Update: {
                    "comment_id"?: string | null,"contribution_id"?: string,"created_at"?: string,"id"?: never,"kind"?: string,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "comment_id": string | null,"contribution_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"details": string,"id": string,"reason": string,"reporter_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment_id"?: string | null,"contribution_id": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"details"?: string,"id"?: string,"reason": string,"reporter_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "comment_id"?: string | null,"contribution_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"details"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saves": {
                  Row: {
                    "contribution_id": string,"created_at": string,"member_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contribution_id": string,"created_at"?: string,"member_id": string
                  }
                  Update: {
                    "contribution_id"?: string,"created_at"?: string,"member_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saves_contribution_id_fkey"
      columns: ["contribution_id"]
isOneToOne: false
      referencedRelation: "contributions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saves_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"created_at": string,"created_by": string | null,"due_on": string | null,"id": string,"project_id": string,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"id"?: string,"project_id": string,"status"?: string,"title": string
                  }
                  Update: {
                    "assignee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"id"?: string,"project_id"?: string,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["contribution_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "delete_comment":
{ Args: { "p_id": string }; Returns: string
                           },
"explore":
{ Args: { "p_field"?: string,"p_institution"?: string,"p_limit"?: number,"p_offset"?: number,"p_q"?: string,"p_seeking"?: boolean,"p_since"?: string,"p_sort"?: string,"p_status"?: Database["public"]['Enums']["contribution_status"],"p_tag"?: string,"p_type"?: Database["public"]['Enums']["contribution_type"] }; Returns: {
              "author_handle": string,"author_name": string,"comment_count": number,"excerpt": string,"fields": (string)[],"id": string,"published_at": string,"seeking": string,"status": Database["public"]['Enums']["contribution_status"],"tags": (string)[],"title": string,"total": number,"type": Database["public"]['Enums']["contribution_type"],"visibility": Database["public"]['Enums']["visibility"]
            }[]
                           },
"invite_member":
{ Args: { "p_handle": string,"p_id": string,"p_role"?: Database["public"]['Enums']["project_role"] }; Returns: undefined
                           },
"member_profile":
{ Args: { "p_handle": string }; Returns: Json
                           },
"moderate_report":
{ Args: { "p_action": string,"p_report": string }; Returns: string
                           },
"moderation_queue":
{ Args: { "p_status"?: string }; Returns: {
              "author_handle": string,"author_name": string,"comment_id": string,"contribution_id": string,"created_at": string,"details": string,"excerpt": string,"id": string,"is_hidden": boolean,"is_public": boolean,"reason": string,"reporter_handle": string,"reporter_name": string,"status": string,"title": string
            }[]
                           },
"my_invitations":
{ Args: Record<PropertyKey, never>; Returns: {
              "contribution_id": string,"created_at": string,"id": string,"inviter_handle": string,"inviter_name": string,"role": Database["public"]['Enums']["project_role"],"title": string,"type": Database["public"]['Enums']["contribution_type"]
            }[]
                           },
"my_notifications":
{ Args: { "p_filter"?: string,"p_limit"?: number }; Returns: {
              "actor_handle": string,"actor_name": string,"comment_id": string,"contribution_id": string,"created_at": string,"data": Json,"id": number,"kind": string,"read_at": string,"title": string,"type": Database["public"]['Enums']["contribution_type"]
            }[]
                           },
"promote_to_project":
{ Args: { "p_id": string }; Returns: string
                           },
"publish_contribution":
{ Args: { "p_id": string,"p_visibility": Database["public"]['Enums']["visibility"] }; Returns: undefined
                           },
"register_attachment":
{ Args: { "p_filename": string,"p_path": string }; Returns: string
                           },
"remove_member":
{ Args: { "p_id": string,"p_member": string }; Returns: undefined
                           },
"report_content":
{ Args: { "p_comment": string,"p_contribution": string,"p_details"?: string,"p_reason": string }; Returns: undefined
                           },
"request_join":
{ Args: { "p_id": string,"p_message"?: string }; Returns: undefined
                           },
"respond_invitation":
{ Args: { "p_accept": boolean,"p_invitation": string }; Returns: string
                           },
"respond_join_request":
{ Args: { "p_accept": boolean,"p_request": string,"p_role"?: Database["public"]['Enums']["project_role"] }; Returns: string
                           },
"revoke_invitation":
{ Args: { "p_invitation": string }; Returns: string
                           },
"search_members":
{ Args: { "p_institution"?: string,"p_limit"?: number,"p_offset"?: number,"p_q"?: string }; Returns: {
              "account_type": Database["public"]['Enums']["account_type"],"current_work": string,"handle": string,"interests": (string)[],"name": string,"total": number
            }[]
                           },
"set_project_role":
{ Args: { "p_id": string,"p_member": string,"p_role": Database["public"]['Enums']["project_role"] }; Returns: undefined
                           },
"viewer_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"viewer_state":
{ Args: { "p_id": string }; Returns: Json
                           },
"withdraw_join_request":
{ Args: { "p_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_type": "student"|"faculty"|"researcher"|"mentor","contribution_status": "open"|"in_progress"|"paused"|"completed","contribution_type": "idea"|"proposal"|"resource"|"project","project_role": "lead"|"co_researcher"|"contributor"|"mentor","request_status": "pending"|"accepted"|"declined"|"withdrawn","visibility": "private"|"collaborators"|"public"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_type": ["student", "faculty", "researcher", "mentor"],"contribution_status": ["open", "in_progress", "paused", "completed"],"contribution_type": ["idea", "proposal", "resource", "project"],"project_role": ["lead", "co_researcher", "contributor", "mentor"],"request_status": ["pending", "accepted", "declined", "withdrawn"],"visibility": ["private", "collaborators", "public"]
          }
        }
} as const
