#!/bin/bash
set -e;

# Kiểm tra xem các biến môi trường cần thiết đã được cung cấp chưa
if [ -n "${DATABASE_USER:-}" ] && [ -n "${DATABASE_PASSWORD:-}" ] && [ -n "${DATABASE_NAME:-}" ]; then
    echo "Setting up PostgreSQL database and user..."
    echo ${DATABASE_USER};
    echo ${DATABASE_PASSWORD};

    # Chạy lệnh PostgreSQL
    psql -v ON_ERROR_STOP=1 --username "postgres" <<-EOSQL
        -- Tạo cơ sở dữ liệu nếu chưa tồn tại
        CREATE DATABASE "$DATABASE_NAME";

        -- Tạo người dùng mới nếu chưa tồn tại
        DO \$\$
        BEGIN
            IF NOT EXISTS (
                SELECT FROM pg_catalog.pg_roles WHERE rolname = '$DATABASE_USER'
            ) THEN
                CREATE ROLE "$DATABASE_USER" LOGIN PASSWORD '$DATABASE_PASSWORD';
            END IF;
        END
        \$\$;

        -- Gán quyền cho người dùng trên cơ sở dữ liệu
        GRANT ALL PRIVILEGES ON DATABASE "$DATABASE_NAME" TO "$DATABASE_USER";
EOSQL

    echo "PostgreSQL setup completed."
else
  echo ${DATABASE_USER};  
    echo "SETUP INFO: Missing required environment variables!"
fi
