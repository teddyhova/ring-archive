import os
bind='0.0.0.0:'+os.environ.get('PORT','10000')
workers=2
threads=2
worker_class='gthread'
timeout=20
preload_app=True
# Render manages this process. The read-only service has no local control client.
control_socket_disable=True
max_requests=1000
max_requests_jitter=100
accesslog=None # avoid logging search terms, private staging requests or credentials
errorlog='-'
limit_request_line=8190
limit_request_fields=50
limit_request_field_size=8190
