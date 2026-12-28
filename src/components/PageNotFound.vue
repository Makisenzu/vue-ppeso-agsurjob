<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
</script>

<template>
  <Card class="w-full max-w-sm">
    <CardHeader>
      <CardTitle><h1>Page not found</h1></CardTitle>
    </CardHeader>
    <CardFooter>
      <!-- "/" is the landing page, or the dashboard when signed in -->
      <Button as-child class="w-full bg-(--button) max-sm:h-11">
        <AppLink to="/">Go to AGSURJOBS</AppLink>
      </Button>
    </CardFooter>
  </Card>
</template>
