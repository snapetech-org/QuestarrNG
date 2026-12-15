import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, RefreshCw, Key, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { updatePasswordSchema, type UpdatePassword } from "@shared/schema";
import { InterfaceText } from "@/components/InterfaceText";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";

export default function PasswordSettings() {
  const { toast } = useToast();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const form = useForm<UpdatePassword>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async (data: UpdatePassword) => {
      const res = await apiRequest("PATCH", "/api/auth/password", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: <InterfaceText source="interface.password_updated_ff566677" />,
        description: (
          <InterfaceText source="interface.your_password_has_been_changed_suc_5c02a986" />
        ),
      });
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: UpdatePassword) => {
    updatePasswordMutation.mutate(data);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-3">
          <Lock className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg">
            <InterfaceText source={"interface.change_password_81c9aa8e"} />
          </CardTitle>
        </div>
        <CardDescription>
          <InterfaceText source={"interface.update_your_account_password_473e2b45"} />
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currentPassword">
              <InterfaceText source={"interface.current_password_3f24a0d3"} />
            </Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrentPassword ? "text" : "password"}
                className="pe-10"
                {...form.register("currentPassword")}
              />
              <div className="absolute inset-y-0 end-0 flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                  data-i18n-aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                >
                  {showCurrentPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            {form.formState.errors.currentPassword && (
              <p className="text-xs text-red-500">
                <InterfaceText
                  source={
                    form.formState.errors.currentPassword.message ?? "Current password is required"
                  }
                />
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">
              <InterfaceText source={"interface.new_password_a331afd2"} />
            </Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNewPassword ? "text" : "password"}
                className="pe-10"
                {...form.register("newPassword")}
              />
              <div className="absolute inset-y-0 end-0 flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                  data-i18n-aria-label={showNewPassword ? "Hide password" : "Show password"}
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            {form.formState.errors.newPassword && (
              <p className="text-xs text-red-500">
                <InterfaceText
                  source={
                    form.formState.errors.newPassword.message ??
                    "Password must be at least 8 characters"
                  }
                />
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">
              <InterfaceText source={"interface.confirm_new_password_7a80272a"} />
            </Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                className="pe-10"
                {...form.register("confirmPassword")}
              />
              <div className="absolute inset-y-0 end-0 flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  data-i18n-aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-red-500">
                <InterfaceText
                  source={
                    form.formState.errors.confirmPassword.message ?? "Confirm password is required"
                  }
                />
              </p>
            )}
          </div>

          <div className="flex justify-end pt-4 border-t">
            <Button type="submit" disabled={updatePasswordMutation.isPending} className="gap-2">
              {updatePasswordMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <InterfaceText source={"interface.updating_64d870e3"} />
                </>
              ) : (
                <>
                  <Key className="h-4 w-4" />
                  <InterfaceText source={"interface.update_password_ad705ecd"} />
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
