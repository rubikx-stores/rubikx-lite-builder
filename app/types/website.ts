export interface RoleGroup {
  id: number
  name: string
}

export interface Website {
  id: number
  name: string
  domain: string
  // Role groups assigned to this site (ResCompany.roleGroupIds in Odoo).
  roleGroups?: RoleGroup[]
}
