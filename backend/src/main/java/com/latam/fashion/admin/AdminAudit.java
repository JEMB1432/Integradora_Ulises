package com.latam.fashion.admin;

import org.slf4j.LoggerFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

public final class AdminAudit {
    private static final org.slf4j.Logger LOG = LoggerFactory.getLogger("quickui.admin");

    private AdminAudit() {}

    public static void record(String action, String entity, String change) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        String actor = authentication == null ? "system" : clean(authentication.getName());
        Runnable write = () -> LOG.info("admin_change actor={} action={} entity={} change={}", actor, action, clean(entity), change);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { write.run(); }
            });
        } else {
            write.run();
        }
    }

    public static String clean(String value) {
        return value.replaceAll("[^A-Za-z0-9@._:/+-]", "_");
    }
}
