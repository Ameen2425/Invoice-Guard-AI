"""Initialize PyMySQL as MySQLdb shim for Django MySQL compatibility."""
import pymysql

pymysql.install_as_MySQLdb()
