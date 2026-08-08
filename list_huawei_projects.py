#!/usr/bin/env python3
"""
列出华为云账号下的所有项目
用于查找指定区域的项目ID
"""
from huaweicloudsdkcore.auth.credentials import GlobalCredentials
from huaweicloudsdkcore.exceptions import exceptions
from huaweicloudsdkiam.v3 import IamClient, KeystoneListProjectsRequest
from huaweicloudsdkiam.v3.region.iam_region import IamRegion

# 华为云认证信息
AK = "HPUALGQKL5M5WAMLBLCB"
SK = "SyDyPOIySAZaNd09wRxm0VSU822y3zUdxewEaHfz"

try:
    # 初始化全局认证（用于IAM服务）
    credentials = GlobalCredentials(AK, SK)

    # 创建IAM客户端
    client = IamClient.new_builder() \
        .with_credentials(credentials) \
        .with_region(IamRegion.value_of("cn-north-4")) \
        .build()

    # 列出所有项目
    request = KeystoneListProjectsRequest()
    response = client.keystone_list_projects(request)

    print("=" * 80)
    print("华为云项目列表")
    print("=" * 80)
    print()

    if response.projects:
        for project in response.projects:
            print(f"项目名称: {project.name}")
            print(f"项目ID:   {project.id}")
            if hasattr(project, 'description') and project.description:
                print(f"描述:     {project.description}")
            print("-" * 80)
    else:
        print("未找到任何项目")

    print()
    print("请找到'华北-北京四'或类似名称对应的项目ID")

except exceptions.ClientRequestException as e:
    print(f"错误：{e.status_code}")
    print(f"错误信息：{e.error_msg}")
    print(f"请求ID：{e.request_id}")
except Exception as e:
    print(f"发生错误：{str(e)}")
