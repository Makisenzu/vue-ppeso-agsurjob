<script setup lang="ts">
import { BetweenHorizontalEnd, Home, Settings2, ChevronUp, ChevronRight, LayoutDashboard, UserRound } from '@lucide/vue'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '@/components/ui/sidebar'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { Avatar, AvatarFallback} from '@/components/ui/avatar' 
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useProvincialPesoSidebar } from '@/composables/peso/provincialPeso/useProvincialPesoSidebar'

const {
  contactSubItems,
  settingsSubItems,
  sections,
  standaloneItems,
  isItemActive,
  isSectionActive,
  state,
  isMobile,
  displayName,
  userInitials,
  userEmail,
  isVerified,
  isLoading,
  isActive,
  accountRoute,
  collapseSidebar,
  handleSignOut,
} = useProvincialPesoSidebar()
</script>

<template>
  <Sidebar collapsible="icon" class="border-r border-sidebar-border/50">
    
    <template v-if="isLoading">
      <SidebarHeader class="p-4 flex items-center w-full">
        <Skeleton v-if="state === 'expanded'" class="h-7 w-32 mr-auto" />
        <Skeleton v-else class="size-8 rounded-md mx-auto" />
      </SidebarHeader>

      <SidebarContent class="px-2 space-y-6">
        <div class="space-y-2 pt-2">
          <Skeleton v-if="state === 'expanded'" class="h-3 w-16 mx-2 mb-3" />
          <div v-for="i in 3" :key="'gen-'+i" class="flex items-center gap-3 h-9 px-2">
            <Skeleton class="size-4 shrink-0 rounded" />
            <Skeleton v-if="state === 'expanded'" class="h-4 flex-1 max-w-27.5" />
          </div>
        </div>

        <div class="h-px bg-sidebar-border/50 my-1 mx-2" />

        <div class="space-y-2">
          <Skeleton v-if="state === 'expanded'" class="h-3 w-20 mx-2 mb-3" />
          <div v-for="i in 3" :key="'job-'+i" class="flex items-center gap-3 h-9 px-2">
            <Skeleton class="size-4 shrink-0 rounded" />
            <Skeleton v-if="state === 'expanded'" class="h-4 flex-1 max-w-22.5" />
          </div>
        </div>

        <div class="h-px bg-sidebar-border/50 my-1 mx-2" />

        <div class="space-y-2">
          <Skeleton v-if="state === 'expanded'" class="h-3 w-14 mx-2 mb-3" />
          <div v-for="i in 3" :key="'oth-'+i" class="flex items-center gap-3 h-9 px-2">
            <Skeleton class="size-4 shrink-0 rounded" />
            <Skeleton v-if="state === 'expanded'" class="h-4 flex-1 max-w-30" />
            <Skeleton v-if="state === 'expanded'" class="size-3 ml-auto rounded" />
          </div>
        </div>
      </SidebarContent>

      <SidebarFooter class="p-2">
        <div class="w-full flex items-center gap-2 h-12" :class="state === 'collapsed' ? 'justify-center p-0' : 'justify-start px-2'">
          <Skeleton class="size-8 rounded-lg shrink-0" />
          <div v-if="state === 'expanded'" class="space-y-1.5 flex-1 min-w-0 pr-2">
            <Skeleton class="h-4 w-[85%]" />
            <Skeleton class="h-3 w-[60%]" />
          </div>
        </div>
      </SidebarFooter>
    </template>

    <template v-else>
      <SidebarHeader class="p-2 flex items-center w-full transition-all duration-200">
  
        <div v-if="state === 'expanded'" class="w-full max-w-50 flex justify-start mr-auto p-2">
          <img src="/src/assets/images/agsur-logo.webp" alt="AGSURJOBS Logo" class="dark:hidden w-full h-auto object-contain">
          <img src="/src/assets/images/agsur-logo-dark.webp" alt="AGSURJOBS Logo" class="hidden dark:block w-full h-auto object-contain">
        </div>
        <div v-else class="flex items-center justify-center size-8 mx-auto overflow-hidden">
          <img src="/src/assets/images/agsur.png" alt="AGSURJOBS Seal" class="size-full object-contain">
        </div>

      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>General</SidebarGroupLabel>
          <SidebarMenuItem>
              <SidebarMenuButton as-child :tooltip="'Home'">
                  <AppLink :to="{ name: 'login' }" @click="collapseSidebar">
                    <Home />
                    <span>Home</span>
                  </AppLink>
              </SidebarMenuButton>
              <SidebarMenuButton as-child :tooltip="'Dashboard'" :is-active="isActive('provincial-peso-dashboard')">
                  <AppLink :to="{ name: 'provincial-peso-dashboard' }" @click="collapseSidebar">
                    <LayoutDashboard />
                    <span>Dashboard</span>
                  </AppLink>
              </SidebarMenuButton>
              <SidebarMenuButton as-child :tooltip="'Entry of Applicants'" :is-active="isActive('provincial-peso-entry')">
                  <AppLink :to="{ name: 'provincial-peso-entry' }" @click="collapseSidebar">
                    <BetweenHorizontalEnd />
                    <span>Entry of Applicants</span>
                  </AppLink>
              </SidebarMenuButton>
          </SidebarMenuItem>
          
          <div class="my-1 h-px bg-sidebar-border" />
          <SidebarGroupContent>
            <SidebarMenu>
              <template v-for="section in sections" :key="section.title">
                <!-- Expanded (and the mobile sheet): one collapsible button per section -->
                <Collapsible
                  v-if="state === 'expanded' || isMobile"
                  as-child
                  :default-open="isSectionActive(section)"
                  class="group/collapsible"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger as-child>
                      <SidebarMenuButton :tooltip="section.title" :is-active="isSectionActive(section)">
                        <component :is="section.icon" />
                        <span>{{ section.title }}</span>
                        <ChevronRight class="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem v-for="item in section.items" :key="item.title">
                          <SidebarMenuSubButton as-child :is-active="isItemActive(item)">
                            <AppLink :to="item.to" @click="collapseSidebar">
                              <component :is="item.icon" />
                              <span>{{ item.title }}</span>
                            </AppLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>

                <!-- Collapsed to icons: sub-menus can't open, so every page keeps its own icon -->
                <template v-else>
                  <SidebarMenuItem v-for="item in section.items" :key="item.title">
                    <SidebarMenuButton as-child :tooltip="item.title" :is-active="isItemActive(item)">
                      <AppLink :to="item.to" @click="collapseSidebar">
                        <component :is="item.icon" />
                        <span>{{ item.title }}</span>
                      </AppLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </template>
              </template>

              <!-- Companies, Skills Training and Wellness: their own buttons, outside the sections -->
              <SidebarMenuItem v-for="item in standaloneItems" :key="item.title">
                <SidebarMenuButton as-child :tooltip="item.title" :is-active="isItemActive(item)">
                  <AppLink :to="item.to" @click="collapseSidebar">
                    <component :is="item.icon" />
                    <span>{{ item.title }}</span>
                  </AppLink>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <div class="my-1 h-px bg-sidebar-border" />

              <SidebarGroupLabel>System</SidebarGroupLabel>
              <SidebarMenuItem>
                <Collapsible as-child default-close class="group/collapsible">
                  <div>
                    <CollapsibleTrigger as-child>
                      <SidebarMenuButton :tooltip="'Settings'">
                        <Settings2 />
                        <span>Settings</span>
                        <ChevronRight class="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem v-for="subItem in settingsSubItems" :key="subItem.title">
                          <SidebarMenuSubButton as-child>
                            <AppLink to="" @click="collapseSidebar">
                              <span>{{ subItem.title }}</span>
                            </AppLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <Collapsible as-child default-close class="group/collapsible">
                  <div>
                    <CollapsibleTrigger as-child>
                      <SidebarMenuButton :tooltip="'Support'">
                        <UserRound />
                        <span>Support</span>
                        <ChevronRight class="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem v-for="subItem in contactSubItems" :key="subItem.title">
                          <SidebarMenuSubButton as-child>
                            <AppLink to="" @click="collapseSidebar">
                              <span>{{ subItem.title }}</span>
                            </AppLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu :modal="false">
              <DropdownMenuTrigger as-child>
                <SidebarMenuButton 
                  class="w-full flex items-center gap-2 h-12 data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                  :class="state === 'collapsed' ? 'justify-center p-0' : 'justify-start px-2'"
                >
                  <Avatar class="size-8 rounded-lg shrink-0">
                    <AvatarFallback class="rounded-lg">{{ userInitials }}</AvatarFallback>
                  </Avatar>
                  
                  <div v-if="state === 'expanded'" class="min-w-0 flex-1 text-left text-sm leading-tight pr-2">
                    <div class="flex items-center gap-1.5 w-full min-w-0">
                      <span class="truncate font-semibold">{{ displayName }}</span>
                      <Badge 
                        :variant="isVerified ? 'default' : 'secondary'"
                        class="text-[9px] px-1 py-0 h-3.5 uppercase tracking-wider font-extrabold shrink-0 select-none"
                        :class="isVerified ? 'bg-emerald-600 hover:bg-emerald-600 text-white' : 'bg-amber-500 hover:bg-amber-500 text-black'"
                      >
                        {{ isVerified ? 'Verified' : 'Not Verified' }}
                      </Badge>
                    </div>
                    <span class="truncate text-xs text-muted-foreground block">{{ userEmail }}</span>
                  </div>
                  
                  <ChevronUp v-if="state === 'expanded'" class="ml-auto size-4 shrink-0" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>

              <DropdownMenuContent 
                :side="isMobile ? 'top' : 'right'" 
                align="end" 
                class="w-64 p-1 mb-2 data-[side=right]:ml-2"
              >
                <div class="flex items-center gap-2 px-2 py-1.5 text-sm font-normal">
                  <Avatar class="size-8 rounded-lg shrink-0">
                    <AvatarFallback class="rounded-lg">{{ userInitials }}</AvatarFallback>
                  </Avatar>
                  
                  <div class="min-w-0 flex-1 text-left text-sm leading-tight">
                    <div class="flex items-center gap-1.5 w-full min-w-0">
                      <span class="truncate font-semibold text-foreground">{{ displayName }}</span>
                      <Badge 
                        :variant="isVerified ? 'default' : 'secondary'"
                        class="text-[9px] px-1 py-0 h-3.5 uppercase tracking-wider font-extrabold shrink-0 select-none"
                        :class="isVerified ? 'bg-emerald-600 hover:bg-emerald-600 text-white' : 'bg-amber-500 hover:bg-amber-500 text-black'"
                      >
                        {{ isVerified ? 'Verified' : 'Pending' }}
                      </Badge>
                    </div>
                    <span class="truncate text-xs text-muted-foreground block">{{ userEmail }}</span>
                  </div>
                </div>
                
                <div class="my-1 h-px bg-sidebar-border" />

                <DropdownMenuItem as-child class="cursor-pointer gap-2">
                  <AppLink :to="accountRoute" @click="collapseSidebar">
                    <UserRound class="size-4" />
                    <span>Account</span>
                  </AppLink>
                </DropdownMenuItem>
                
                <div class="my-1 h-px bg-sidebar-border" />
                
                <DropdownMenuItem class="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 gap-2" @click="handleSignOut">
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </template>

  </Sidebar>
</template>