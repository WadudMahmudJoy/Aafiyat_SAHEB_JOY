BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE audit_logs DROP CONSTRAINT audit_logs_action_check;
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_action_check CHECK(action IN (
 'settings.update','offer.create','offer.update','content.save','content.upload','content.remove-image',
 'admin.role','admin.activate','admin.deactivate','admin.revoke','invitation.create','invitation.revoke','invitation.expire','invitation.delivery',
 'onboarding.start','onboarding.mail','onboarding.verify','onboarding.provision','onboarding.close','onboarding.enroll','onboarding.activate',
 'category.create','category.update','product.create','product.update','variant.create','variant.update',
 'product.lifecycle','gallery.upload','gallery.metadata','gallery.cover','gallery.reorder','gallery.remove'
));
COMMIT;
