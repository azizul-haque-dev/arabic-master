"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function ActionResultDialog({
    open,
    onOpenChange,
    title = "Action failed",
    description,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    description: string;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-error-bg">
                        <AlertCircle className="h-5 w-5 text-error" aria-hidden="true" />
                    </div>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="text-sm leading-6">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>OK</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
